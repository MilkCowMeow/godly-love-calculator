const assert=require('node:assert/strict'),fs=require('node:fs'),{T,data}=require('./load_simulation.cjs');
const member=(cardId,extra={})=>({cardId,level:80,imprint:5,mode:'auto',...extra});
const base={members:[member('C01_SSR_002'),member('C03_SSR_001'),member('C02_SSR_002'),member('C01_SSR_003')],target:'dummy',rounds:10,dummy:{referenceHP:100000,defence:2000,speed:2000}};
const r=T.run(data,base,20261016),r2=T.run(data,base,20261016);assert.ok(r.ok,r.error);assert.equal(r.total,r2.total);assert.deepEqual(r.events,r2.events);assert.equal(r.rows.length,10);
for(const row of r.rows){assert.equal(row.total,row.members.reduce((a,m)=>a+m.damage,0));for(const m of row.members)assert.equal(m.damage,m.direct+m.dot);}
assert.equal(r.total,r.rows.reduce((a,x)=>a+x.total,0));assert.ok(r.rows.some(row=>row.members[0].dot>0),'持续伤害归施加者');assert.ok(r.events.filter(e=>e.skill).every(e=>e.actor!=='1_0'),'人偶无主动行为');assert.equal(r.enemies[0].hp,null);
const quick=T.run(data,{...base,members:[member('C01_SSR_002',{mode:'basic',overrides:{Speed:5000}}),member('C02_SSR_002',{mode:'basic',overrides:{Speed:1000}})],rounds:3},5);assert.ok(quick.ok,quick.error);assert.ok(quick.rows[0].members[0].actions.filter(a=>a.kind==='main').length>1,'高速队员同统计行多动');
const cd=T.run(data,{...base,members:[member('C01_SSR_002',{mode:'ultimate'})],rounds:8},6);assert.ok(cd.ok,cd.error);const main=cd.events.filter(e=>e.skill&&e.kind==='main').map(e=>e.skill);assert.equal(main[0],'C01_SSR_002S2');assert.equal(main[1],'C01_SSR_002S1');assert.equal(main[4],'C01_SSR_002S2');
const bossSim=new T.Simulation(data,{...base,target:'tower50',members:[member('C01_SSR_002',{mode:'wait',overrides:{MaxHP:1e9}})],rounds:5},7);const bossBase=bossSim.units.find(u=>u.isBoss).stats.Attack,bossRes=bossSim.run();assert.ok(bossRes.ok,bossRes.error);const boss=bossSim.units.find(u=>u.isBoss);assert.ok(boss.stats.Attack>bossBase,'Boss自身回合叠攻击');assert.equal(bossSim.units.filter(u=>u.camp===1).length,2);const solo=new T.Simulation(data,{...base,target:'tower50',includeMinion:false},1);assert.equal(solo.units.filter(u=>u.camp===1).length,1);
const edited=T.run(data,{...base,actions:{1:{0:'wait'}}},8);assert.ok(edited.ok,edited.error);assert.ok(!edited.rows[0].members[0].actions.some(a=>a.kind==='main'),'逐轮策略停手');
const samples=[1,2,3,4].map(seed=>T.run(data,base,seed)),mean=T.aggregate(samples,10);assert.ok(mean.ok);assert.equal(mean.total,samples.reduce((a,x)=>a+x.total,0)/4);assert.ok(Math.abs(mean.total-mean.rows.reduce((a,x)=>a+x.total,0))<1e-7);assert.ok(mean.standardError>0);
const teamReports=[];for(let start=0;start<data.cards.length;start+=4)for(const seed of [1,6,99]){const members=data.cards.slice(start,start+4).map(c=>member(c.id));if(!members.length)continue;for(const target of ['dummy','tower50']){const x=T.run(data,{...base,target,members,rounds:12},seed);teamReports.push({cards:members.map(m=>m.cardId),target,seed,ok:x.ok,error:x.error,total:x.total});if(x.ok){assert.ok(Number.isFinite(x.total));assert.equal(x.total,x.rows.reduce((a,r)=>a+r.total,0));for(const row of x.rows)assert.equal(row.total,row.members.reduce((a,m)=>a+m.damage,0));}}}
fs.writeFileSync(__dirname+'/research/team_integration_scan.json',JSON.stringify(teamReports,null,2));
const failed=teamReports.filter(r=>!r.ok);
const expectedBlock=r=>r.cards.includes('C02_SSR_020')&&r.error.includes('C02_SSR_020 的强化效果 2_1')&&r.error.includes('C02_SSR_020 的强化效果 2_2');
console.log(JSON.stringify({baseline:r.total,ATB:quick.rows[0].members.map(m=>m.actions.length),cooldown:main,bossAttack:[bossBase,boss.stats.Attack],mean:mean.total,teamCases:teamReports.length,blocked:failed.filter(expectedBlock).length,failed:failed.filter(r=>!expectedBlock(r))},null,2));
assert.deepEqual(failed.filter(r=>!expectedBlock(r)),[],'其它配队须正常计算');
if(['catalog_015795','catalog_016108'].includes(data.catalog)){
 assert.equal(failed.length,6,'源表有冲突的未开放卡在高星混队时须明确阻断');
 const zero=T.run(data,{...base,members:[member('C02_SSR_020',{imprint:0})],rounds:6},1234);
 assert.equal(zero.ok,true,zero.error);
 const high=T.run(data,{...base,members:[member('C02_SSR_020',{imprint:3})],rounds:6},1234);
 assert.equal(high.ok,false);assert.equal(high.total,null);
 assert.ok(expectedBlock({cards:['C02_SSR_020'],error:high.error}));
}
const fixed=T.run(data,{...base,members:[member('C03_SSR_012')],rounds:6},1234);assert.equal(fixed.ok,true,fixed.error);
const malformed=structuredClone(data);malformed.skills.C03_SSR_012S1.configs[0].value.Fun='AddStatus';malformed.skills.C03_SSR_012S1.configs[0].value.FID='DefinitelyMissingStatus';malformed.skills.C03_SSR_012S1.configs[0].value.Rate=1;
const invalid=T.run(malformed,{...base,members:[member('C03_SSR_012')],rounds:6},1234);assert.equal(invalid.ok,false);assert.equal(invalid.total,null);assert.match(invalid.error,/DefinitelyMissingStatus/);console.log('连续战斗集成测试通过；誓约束缚纳入混队测试，其他未定义状态仍明确阻断。');
