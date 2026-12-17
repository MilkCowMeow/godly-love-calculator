'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {T,data}=require('./load_simulation.cjs'),B=global.GLBattle;
const catalog=JSON.parse(fs.readFileSync(__dirname+'/catalog_data.json','utf8'));
const releases={
 catalog_014774:{asOf:'2026-10-20',versionGate:'',gift:'Hero/C02_R_002/Sound/C02_R_003_Lvup',descriptionKey:'T_Skill_Description_C02_SSR_009S1'},
 catalog_014866:{asOf:'2026-10-23',versionGate:'Version_C04_SSR_004',gift:'Hero/C02_R_003/Sound/C02_R_003_Lvup',descriptionKey:'T_Skill_Description_C04_SSR_006S1'},
 catalog_015084:{asOf:'2026-11-03',versionGate:'Version_C04_SSR_004',gift:'Hero/C02_R_003/Sound/C02_R_003_Lvup',descriptionKey:'T_Skill_Description_C04_SSR_006S1'},
 catalog_015480:{asOf:'2026-11-17',versionGate:'Version_C04_SSR_004',gift:'Hero/C02_R_003/Sound/C02_R_003_Lvup',descriptionKey:'T_Skill_Description_C04_SSR_006S1'},
 catalog_016108:{asOf:'2026-12-15',versionGate:'Version_C04_SSR_004',gift:'Hero/C02_R_003/Sound/C02_R_003_Lvup',descriptionKey:'T_Skill_Description_C04_SSR_006S1'},
 catalog_015795:{asOf:'2026-12-01',versionGate:'Version_C04_SSR_004',gift:'Hero/C02_R_003/Sound/C02_R_003_Lvup',descriptionKey:'T_Skill_Description_C04_SSR_006S1'}
};
const release=releases[data.catalog];assert.ok(release,'资源版本须有明确回归预期：'+data.catalog);
assert.equal(catalog.catalog,data.catalog);
assert.equal(data.asOf,release.asOf);assert.equal(catalog.asof,release.asOf);
const midDecember=data.catalog==='catalog_016108';
const december=['catalog_015795','catalog_016108'].includes(data.catalog),cardCount=midDecember?304:december?288:192;
assert.equal(data.cards.length,cardCount);assert.equal(catalog.cards.length,cardCount);
assert.equal(data.cards.reduce((count,card)=>count+card.skills.length,0),midDecember?923:december?875:583);
assert.equal(Object.keys(data.skills).length,midDecember?929:december?881:586);assert.equal(Object.keys(data.statuses).length,december?102:97);
assert.equal(data.cards.reduce((count,card)=>count+card.imprint.length,0),midDecember?1520:december?1440:960);
assert.equal(data.cards.reduce((count,card)=>count+card.ascend.length,0),260);
assert.equal(data.cards.find(c=>c.id==='C04_SSR_004').raw.VersionControl,release.versionGate);
assert.equal(data.cards.find(c=>c.id==='C02_R_004').raw.GiftSounds,release.gift);
assert.equal(data.skills.C04_SSR_006S1.raw.Description,release.descriptionKey);
for(const sid of ['C04_SSR_004S1','C04_SSR_004S2','C04_SSR_004S3']){
 assert.ok(data.skills[sid].description||december&&data.skills[sid].descriptionSource==='unlocalized','指缝柔光技能须保留当前译文或记录新版缺失：'+sid);
 assert.equal(catalog.cards.find(c=>c.id==='C04_SSR_004').skills.find(s=>s.id===sid).description,data.skills[sid].description);
}
assert.equal(data.publicVariables.BuildinResistance,.1);
const afterNovember3=['catalog_015084','catalog_015480','catalog_015795','catalog_016108'].includes(data.catalog),november17=data.catalog==='catalog_015480';
const featuredCard=midDecember?'C02_SSR_007':december?'C04_SSR_007':november17?'C01_SSR_007':afterNovember3?'C03_SSR_006':'C02_SSR_006';
if(!november17)assert.equal(data.cards.find(c=>c.id===featuredCard).availability,'current_announced');
if(afterNovember3)assert.equal(data.cards.find(c=>c.id==='C02_SSR_006').availability,'past_announced');
assert.equal(data.cards.find(c=>c.id==='C04_SSR_006').availability,'past_announced');
for(const id of catalog.currentEventIds)assert.ok(catalog.events.some(e=>e.id===id),'当前活动编号须能解析：'+id);
for(const sk of Object.values(data.skills))assert.doesNotMatch(sk.description,/\[[^\]]+:[^\]]+:[^\]]+\]/,'技能说明须清理客户端链接标记');
for(const sk of Object.values(data.skills))assert.ok(!sk.name.startsWith('T_'),'缺少名称文本的辅助技能保留已知名称');
assert.equal(data.skills.C02_SSR_006S2.raw.CoolDown,'4');
const heal=data.skills.C02_SSR_006S1.configs.find(c=>c.key==='Fun'&&c.value.Fun==='AddHP');assert.equal(heal.value.ValueConvert.Rate,.08);
const paired=catalog.cards.find(c=>c.id==='C02_SSR_006');assert.equal(paired.availability,afterNovember3?'past_announced':'current_announced');assert.equal(paired.skills.find(s=>s.id==='C02_SSR_006S2').row.CoolDown,'4');assert.equal(paired.skills.find(s=>s.id==='C02_SSR_006S1').configs.find(c=>c.value.Fun==='AddHP').value.ValueConvert.Rate,.08);
assert.match(catalog.eventDates.C02_SSR_006,/11\.03 14:00/);assert.equal(catalog.featuredCard,featuredCard);assert.equal(catalog.cards.find(c=>c.id==='C04_SSR_006').availability,'past_announced');
assert.ok(catalog.events.find(e=>e.id==='BranchC02_SSR_006').officialId);assert.ok(catalog.notices.some(n=>n.id==='news_3617'&&n.text.includes('2026年11月3日 14:00')));
const chronicleIds=cid=>['Branch','ActivitySummon','ActivitySignIn'].map(prefix=>prefix+cid);
if(afterNovember3){
 assert.equal(data.skills.C03_SSR_006S2.raw.AttRate,'1.24');assert.equal(data.skills.C02_SSR_001S1.raw.AttRate,midDecember?'1.2':'1');assert.equal(data.skills.C02_SSR_001S2.raw.AttRate,midDecember?'1.8':'1.44');
 const passive=data.skills.C03_SSR_006S3.configs,revive=passive.find(c=>c.key==='Fun'&&c.value.Fun==='Revive').value;
 assert.equal(revive.Trigger,'SelfDead');assert.deepEqual(revive.ValueConvert,{Rate:.5,Property:'MaxHP'});assert.equal(passive.find(c=>c.key==='AttackFinalRate').value,.08);
 assert.equal(catalog.cards.find(c=>c.id==='C03_SSR_006').availability,november17||december?'past_announced':'current_announced');assert.match(catalog.eventDates.C03_SSR_006,/11\.17 14:00/);
 for(const id of chronicleIds('C03_SSR_006'))assert.equal(catalog.currentEventIds.includes(id),!november17&&!december,id+'开放状态');
 assert.ok(!catalog.currentEventIds.includes('BranchC02_SSR_006'));assert.ok(catalog.notices.some(n=>n.id==='news_3677'&&/2026年11月17日\s*14:00/.test(n.text)));
 assert.equal(data.incompleteSourceCards.length,december?0:80);assert.equal(new Set(data.incompleteSourceCards.map(c=>c.id)).size,december?0:80);
 for(const row of data.incompleteSourceCards){assert.ok(!data.cards.some(c=>c.id===row.id));assert.ok(row.missingSkillIDs.length);assert.ok(row.missingSkillIDs.every(id=>!data.skills[id]));}
}
if(december){
 for(const id of ['C01_SSR_004','C01_SSR_005'])assert.equal(data.cards.find(c=>c.id===id).availability,'current_base');
 for(const id of [...chronicleIds(featuredCard),'BattlePassC03_SR_004',midDecember?'ActivitySummonC01_SSR_002':'ActivitySummonC04_SSR_001'])assert.ok(catalog.currentEventIds.includes(id));
 assert.equal(data.skills.C01_SSR_005S2.raw.AttRate,'0.58');
 const spring=data.skills.C01_SSR_005S3.configs[0].value.SubFuns.find(x=>x.FID==='Shield');
 assert.equal(spring.ValueConvert.Rate,.06);
 assert.equal(catalog.events.find(e=>e.id==='BranchC04_SSR_007').closeAt,'2026-12-15T14:00:00+08:00');
 assert.equal(catalog.events.find(e=>e.id==='BattlePassC03_SR_004').closeAt,'2026-12-29T14:00:00+08:00');
}
if(november17){
 assert.equal(data.skills.C04_R_100S3.raw.Description,'T_Skill_Description_C01_SR_003S3');
 assert.equal(data.cards.find(c=>c.id==='C03_SSR_006').availability,'past_announced');
 const card=catalog.cards.find(c=>c.id===featuredCard),branch=catalog.events.find(e=>e.id==='Branch'+featuredCard);
 const open=branch.status==='current';
 assert.ok(open||branch.status==='future','纪事状态须明确区分已经开放与维护待开');
 assert.equal(card.availability,open?'current_announced':'future_candidate');
 assert.equal(data.cards.find(c=>c.id===featuredCard).availability,card.availability);
 assert.match(catalog.eventDates[featuredCard],/11\.17.*12\.01 14:00/);
 for(const id of chronicleIds(featuredCard)){
  const event=catalog.events.find(e=>e.id===id);
  assert.equal(event.status,branch.status,id+'与主纪事开放状态同步');
  assert.equal(event.closeAt,'2026-12-01T14:00:00+08:00');
  assert.equal(event.officialId,branch.officialId,id+'与主纪事关联同一公告');
  assert.equal(catalog.currentEventIds.includes(id),open,id+'当前活动集合与开放状态同步');
 }
 assert.ok(catalog.notices.some(n=>n.id===branch.officialId),'旧时美好应附官方预告或正式公告');
}
for(let floor=1;floor<=50;floor++)for(const e of data.trials[floor].enemies){assert.equal(e.stats.ResistanceRate,Math.fround(e.isBoss?.1:.05));}
assert.deepEqual(data.trials[50].enemies,data.tower50.enemies,'兼容50层入口与新试炼目录一致');
const sim=new T.Simulation(data,{members:[{cardId:'C01_SSR_001',level:80,imprint:0}],target:'dummy',dummy:{referenceHP:100000,defence:0,speed:1,resistance:0},rounds:1},1),owner=sim.units[0],target=sim.units[1];owner.stats.EffectHitRate=0;target.stats.ResistanceRate=0;
const action={actor:owner,skill:data.skills[owner.normal],hitTypes:{}},ctx=sim.context(owner,target,action);sim.random=()=>.92;
assert.equal(sim.effectResisted(owner,target,{Fun:'AddStatus',FID:'ReduceAttack',IgnoreDodge:true},action,ctx),true,'10%内置抵抗将92%抽样阻挡');
sim.data={...data,publicVariables:{...data.publicVariables,BuildinResistance:.05}};
assert.equal(sim.effectResisted(owner,target,{Fun:'AddStatus',FID:'ReduceAttack',IgnoreDodge:true},action,ctx),false,'实际战斗读取数据中的内置抵抗参数');
sim.data=data;target.props.IgnoreBuildinResist=1;assert.equal(sim.effectResisted(owner,target,{Fun:'AddStatus',FID:'ReduceAttack',IgnoreDodge:true},action,ctx),false);
assert.ok(Math.abs(B.effectChance(.75,.2,.1)-.675)<1e-6);
for(const c of data.cards){assert.ok(c.name&&!c.name.startsWith('T_'));const same=catalog.cards.find(x=>x.id===c.id);for(const sid of c.skills){if(!data.skills[sid])continue;assert.deepEqual(same.skills.find(s=>s.id===sid).row,data.skills[sid].raw,'全部卡牌的图鉴技能原表与计算器一致');}}
console.log(`通过：${data.catalog}双站数据及版本变更、共奏心音8%治疗/4回合冷却、内置抵抗数据驱动、50层敌方抗性、活动档期与${cardCount}卡技能一致性。`);
