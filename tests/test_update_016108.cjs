'use strict';
const assert=require('node:assert/strict');
const {T,data}=require('./load_simulation.cjs'),details=require('./trial_details.js');
const hero='C02_SSR_007',bossid='MB005_3_C02_SSR_007',stage=hero+'_14';
const mkPlan=star=>({target:'chronicle',chronicleStage:stage,members:[hero,'C01_SSR_001','C04_SSR_002','C03_SSR_004'].map((cardId,i)=>({cardId,imprint:i?0:star,level:60,hpRate:i===2?.4:1,mode:'auto'})),rounds:8,actions:{}});
const sim=(star=3,seed=12)=>{const s=new T.Simulation(data,mkPlan(star),seed);for(const u of s.units)s.refresh(u);return s;};
const f=Math.fround;
function foeAct(s,damage){const actor=s.units[4];return {kind:'main',main:true,actor,selected:s.units[1],skill:s.data.skills[damage?bossid+'S2':'C03_SSR_001S2']};}
function emit(s,damage=false){s.trigger(s.units[0],'AnyEnemyAfterSkill',foeAct(s,damage));}
function bleed(s){for(const u of s.alive(0)){s.addStatus(s.units[4],u,'Bleed',2,100,null);s.addStatus(s.units[4],u,'Bleed',2,100,null);}}
const status=(u,id)=>u.statuses.filter(x=>x.id===id);
const results={};
for(const star of [0,1,2,3,4,5]){
 const s=sim(star),[h,a,b,c,m]=s.units;
 assert.equal(h.level,80);
 assert.equal(m.card.id,bossid);
 assert.equal(m.stats.Defence,12960);
 assert.equal(m.cooldowns[bossid+'S2'],2);
 assert.equal(s.choose(m).skill.id,bossid+'S1');
 assert.equal(h.skills.includes(hero+'S3'),star>=3);
 bleed(s);emit(s,true);
 assert.ok(s.alive(0).every(u=>status(u,'Bleed').length===2));
 emit(s);
 assert.ok(s.alive(0).every(u=>status(u,'Bleed').length===(star>=3?1:2)));
 assert.equal(status(b,'Shield').length,star>=3?1:0);
 if(star>=3){
  assert.equal(status(b,'Shield')[0].rounds,2);
  assert.ok(Math.abs(status(b,'Shield')[0].value-h.stats.MaxHP*.18)<.01);
  assert.equal(h.cooldowns[hero+'S3'],3);
  emit(s);assert.ok(s.alive(0).every(u=>status(u,'Bleed').length===1));
 }
 results['passive'+star]={hp:h.stats.MaxHP,shield:status(b,'Shield')[0]?.value||0,cd:h.cooldowns[hero+'S3']||0,bleeds:s.alive(0).map(u=>status(u,'Bleed').length)};
}
{
 const s=sim(),[h,a,b,c,m]=s.units;emit(s);
 assert.ok(status(b,'Shield').length===1);
 assert.equal(h.cooldowns[hero+'S3'],3);
 s.nextActor=()=>h;h.config.mode='wait';
 const cdt=[];
 for(let t=1;t<=3;t++){s.step();cdt.push(h.cooldowns[hero+'S3']||0);emit(s);cdt.push(h.cooldowns[hero+'S3']||0);}
 assert.deepEqual(cdt,[2,2,1,1,0,3]);results.cooldown=cdt;
}
{
 const s=sim(),[h,a,b,c,m]=s.units;bleed(s);s.random=()=>.4;m.progress=.7;
 s.skillAction({main:true,kind:'main',actor:h,selected:m,skill:s.data.skills[hero+'S2']});
 const lastClean=s.events.findLastIndex(e=>e.removed?.includes('Bleed')),firstAttack=s.events.findIndex(e=>e.kind==='direct');
 assert.ok(lastClean>0&&lastClean<firstAttack);
 assert.ok(s.alive(0).every(u=>status(u,'Bleed').length===0));
 assert.equal(h.cooldowns[hero+'S2'],4);
 assert.ok(Math.abs(m.progress-.6)<.00001);
 results.ultimate={lastClean,firstAttack,gauge:m.progress};
}
{
 const s=sim(),[h,a,b,c,m]=s.units;s.random=()=>.2;m.progress=.8;
 s.skillAction({main:true,kind:'main',actor:h,selected:m,skill:s.data.skills[hero+'S1']});
 const heal=s.events.find(e=>e.kind==='heal'); assert.equal(heal.target,b.uid);
 assert.equal(heal.healAttempted,Math.trunc(f(f(.11)*h.stats.MaxHP)));
 assert.equal(s.queues[0].kind,'pinch');assert.equal(s.queues[0].actor,a);
 assert.equal(status(m,'ReduceDef').length,0);s.followups();
 assert.equal(status(m,'ReduceDef').length,1);assert.equal(m.stats.Defence,10800);
 assert.ok(Math.abs(m.progress-.5)<.00001);
 results.basic={heal:heal.healAttempted,target:heal.target,gauge:m.progress,def:m.stats.Defence};
 const select=data.skills[hero+'S1'].configs[1].value;
 a.props.RoleNoPinch=1;b.props.Sleep=1;
 assert.deepEqual(s.select(h,select).map(u=>u.uid),[c.uid]);
 c.props.HideOut=1;assert.deepEqual(s.select(h,select),[]);
}
{
 const s=sim(),[h,a,b,c,m]=s.units;s.random=()=>.99;m.progress=.8;
 s.trigger(m,'AnyEnemyAfterSkill',{main:false,kind:'pinch',actor:a,skill:s.data.skills[a.normal],selected:m,hitTypes:{[m.uid]:'normal'}});
 results.resistProbe={gauge:m.progress,resist:s.events.filter(e=>e.kind==='resist').map(e=>e.effect)};
 const html=details.render(s.data,data.chronicles[stage],{kind:'chronicle'});
 results.untranslated=[...new Set([...html.matchAll(/>([A-Za-z_]{3,})<\//g)].map(x=>x[1]))].filter(x=>!['SKILLS','BOSS','Bleed','ReduceDef','Ac_AttackStack'].includes(x));
}
{
 const s=sim(),[h,a,b,c,m]=s.units;s.nextActor=()=>m;s.random=()=>.48;
 for(const u of s.alive(0)){u.hp=1e6;}
 for(let i=0;i<6;i++)s.step();
 results.bossTurns=s.events.filter(e=>e.kind==='main'&&e.actor===m.uid).map(e=>e.skill.slice(-2));
}


const trialProbe=[];
for(let trialFloor=1;trialFloor<=55;trialFloor++){
 const p={...mkPlan(3),target:'tower50',trialFloor,includeMinion:true};
 for(const u of p.members){u.level=40; u.hpRate=1; u.mode='wait';u.overrides={MaxHP:1000000};}
 const s=new T.Simulation(data,p,20261217),h=s.units[0],pass=[];
 const trigger0=s.trigger;
 s.trigger=function(u,name,action,event){
 const before=this.row.members[0].shield;
 const ret=trigger0.call(this,u,name,action,event);
 if(u===h&&name==='AnyEnemyAfterSkill'&&this.row.members[0].shield>before)pass.push([action?.actor?.card.name,action?.skill.id,h.mainCount,action.kind]);
 return ret;
 };
 for(let i=0;i<100&&s.result==='running'&&h.mainCount<10;i++)s.step();
 if(pass.length||[50,55].includes(trialFloor))trialProbe.push([trialFloor,pass]);
}
results.trialTriggers=trialProbe;
results.trialTriggerFloors=trialProbe.filter(([n,p])=>p.length>0).map(([n])=>n);
console.log('trigger floors',results.trialTriggerFloors.join(','));
assert.deepEqual(results.trialTriggerFloors,[11,12,16,18,19,20,21,22,26,28,30,33,34,35,36,38,39,41,45,55]);
assert.deepEqual(results.bossTurns,['S1','S1','S2','S1','S2','S1']);
{
 const s=sim(),[h,a,b,c,m]=s.units;
 s.random=()=>.75;
 m.progress=.6;
 s.addStatus(h,m,'Restrict',1,0,null);
 const apply=(owner,v)=>s.execute(owner,{Fun:'AddTime',TargetCamp:owner===m?'My':'Enemy',Target:'All',Value:v},{actor:owner,kind:'main',selected:m,skill:s.data.skills[owner.normal]},m);
 apply(m,.1);results.restrictPlus=m.progress;
 apply(h,-.1);results.restrictMinus=m.progress;
 s.removeStatuses(h,m,x=>x.id==='Restrict',-1,'clean',null,{Fun:'RemoveDeBuf'});
 s.addStatus(h,m,'Brand',1,0,null);
 m.progress=.6;apply(m,.2);results.brandPlus=m.progress;

}
const ok=Math.abs(results.resistProbe.gauge-.5)<.001&&results.untranslated.length===0&&Math.abs(results.restrictPlus-.6)<.001&&Math.abs(results.restrictMinus-.5)<.001&&Math.abs(results.brandPlus-.7)<.001;

assert.ok(ok,'夹击降低行动值、行动限制、印记与技能详情翻译');
assert.deepEqual(results.resistProbe.resist,['AddStatus']);
assert.equal(data.skills.C02_SSR_001S3.configs[1].value.ConditionAttack.Rate,.0031);
assert.equal(data.skills.C02_SSR_002S2.configs[1].value.ValueConvert.Rate,.11);
assert.equal(data.skills.C02_SSR_004S1.configs[1].value.ValueConvert.Rate,.18);
assert.equal(data.skills.C02_SSR_007S1.configs[1].value.Rate,.3);
console.log('通过：留年心间治疗、净化、夹击、三星护罩、冷却和翡翠宝箱的行动顺序与行动值。');
