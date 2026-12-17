'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {T,data}=require('./load_simulation.cjs'),B=global.GLBattle;
const stageID='C02_SSR_006_14',stage=data.chronicles[stageID];
const member=(cardId,extra={})=>({cardId,level:60,imprint:0,mode:'auto',overrides:{},...extra});
const plan={schemaVersion:2,target:'chronicle',chronicleStage:stageID,trialFloor:17,includeMinion:false,
 members:[member('C02_SSR_006'),member('C01_SSR_001'),member('C03_SSR_001'),member('C04_SSR_001')],rounds:8,actions:{},seed:19};
assert.equal(stage.activityName,'共奏心音');assert.equal(stage.sceneNum,'S14');
assert.equal(T.currentChronicle(data,'2026-10-21T00:00:00+08:00').id,stageID);
assert.equal(T.currentChronicle(data,'2026-10-19T23:59:59+08:00'),null);
const heatID='C03_SSR_006_14',heat=data.chronicles[heatID];
const nostalgiaID='C01_SSR_007_14',nostalgia=data.chronicles[nostalgiaID];
const scarsID='C04_SSR_007_14',scars=data.chronicles[scarsID];
if(heat){
 // openAt carries the existing day-precision representation. These probes
 // check candidate ordering, while actual opening text stays "活动开启后".
 assert.equal(stage.openPrecision,'day');assert.equal(heat.openPrecision,'day');
 assert.equal(T.currentChronicle(data,'2026-11-02T23:59:59+08:00').id,stageID);
 assert.equal(T.currentChronicle(data,'2026-11-03T13:59:59+08:00').id,heatID,'same-day candidates prefer the latest openDate');
 assert.equal(T.currentChronicle(data,'2026-11-03T14:00:00+08:00').id,heatID);
 assert.equal(T.currentChronicle(data,'2026-11-03T23:30:00+08:00').id,heatID);
 assert.equal(T.currentChronicle(data,'2026-11-16T23:59:59+08:00').id,heatID);
 const heatOnly={chronicles:{[heatID]:heat}};
 assert.equal(T.currentChronicle(heatOnly,'2026-11-17T13:59:59+08:00').id,heatID);
 assert.equal(T.currentChronicle(heatOnly,'2026-11-17T14:00:00+08:00'),null);
 assert.equal(T.currentChronicle(heatOnly,'2026-11-17T06:00:00+00:00'),null,'closing boundary uses the same instant in UTC');
}else{
 assert.equal(T.currentChronicle(data,'2026-11-03T13:59:59+08:00').id,stageID);
 assert.equal(T.currentChronicle(data,'2026-11-03T14:00:00+08:00'),null);
}
assert.equal(T.resolveChronicle(data,plan),stage,'explicit stage stays replayable after the event closes');
assert.equal(T.resolveEncounter(data,{target:'dummy'}),null);
assert.throws(()=>T.resolveChronicle(data,{...plan,chronicleStage:'missing'}),/缺少纪事关卡/);
assert.equal(T.run(data,{...plan,chronicleStage:'missing'},1).ok,false);
assert.equal(T.resolveEncounter(data,{target:'tower50',trialFloor:17}).floor,17);
assert.equal(T.encounterData(data,{target:'dummy'}),data);
assert.equal(data.skills.Ac_AttackStack,undefined,'event closure stays separate from the shared player skill library');

assert.equal(nostalgia.activityName,'旧时美好');assert.equal(nostalgia.sceneNum,'S14');
const checkAt='2026-11-17T16:00:00+08:00';
assert.equal(nostalgia.openPrecision,'day');
assert.equal(T.currentChronicle(data,checkAt).id,nostalgiaID);
const nostalgiaOnly={chronicles:{[nostalgiaID]:nostalgia}};
assert.equal(T.currentChronicle(nostalgiaOnly,'2026-12-01T13:59:59+08:00').id,nostalgiaID);
assert.equal(T.currentChronicle(nostalgiaOnly,'2026-12-01T14:00:00+08:00'),null,'the official ending instant remains exclusive');
assert.equal(T.currentChronicle(data,'2026-12-02T12:00:00+08:00').id,scarsID);
const scarsOnly={chronicles:{[scarsID]:scars}};
assert.equal(T.currentChronicle(scarsOnly,'2026-12-15T13:59:59+08:00').id,scarsID);
assert.equal(T.currentChronicle(scarsOnly,'2026-12-15T14:00:00+08:00'),null);
assert.equal(T.currentChronicle(data,'2026-12-15T14:00:00+08:00').id,'C02_SSR_007_14');
assert.equal(T.currentChronicle(data,'2026-12-29T13:59:59+08:00').id,'C02_SSR_007_14');
assert.equal(T.currentChronicle(data,'2026-12-29T14:00:00+08:00'),null);

const rates=[.1,.15,.2,.3,.4,.5];
for(let stars=0;stars<=5;stars++){
 const p=structuredClone(plan);p.members[0].level=1;p.members[0].imprint=stars;p.members[0].hpRate=.5;
 const before=JSON.stringify(p),sim=new T.Simulation(data,p,17),players=sim.units.filter(u=>u.camp===0),boss=sim.units.find(u=>u.camp===1);
 assert.equal(JSON.stringify(p),before,'scene promotion does not rewrite the saved cultivation plan');
 assert.equal(players[0].level,80);assert.equal(players[0].imprint,stars);
 assert.deepEqual(players.slice(1).map(u=>u.level),[60,60,60]);
 assert.equal(boss.card.id,'MB004_1_C02_SSR_006');assert.equal(boss.level,80);assert.equal(boss.unlimited,undefined);
 assert.deepEqual(['MaxHP','Attack','Defence','Speed'].map(k=>boss.base[k]),[30906,3828,9440,3360]);
 assert.ok(boss.immuneList.includes('AntiSleep'));assert.equal(boss.statuses.some(s=>s.id.startsWith('Activity')),false);
 for(const unit of players){
  const buff=unit.statuses.find(s=>/^ActivityBuff/.test(s.id));assert.ok(buff);assert.equal(buff.source,unit.uid);
  const props=global.GLConfig.nativeStatusProperties({...buff,def:sim.data.statuses[buff.id]}).properties;
  assert.equal(props.AttackFinalRate,Math.fround(rates[stars]));assert.equal(props.HPFinalRate,Math.fround(rates[stars]));
  assert.equal(unit.statuses.filter(s=>s.id==='Activity_Main').length,unit.slot===0?1:0);
  assert.equal(unit.hp,unit.stats.MaxHP*(unit.slot===0?.5:1),'initial HP uses the final event-buffed maximum');
 }
 // Use a member with no entry HP/attack aura to verify native final-rate accumulation.
 const owner=players[0],base=owner.nativeBase,imprint=owner.nativeImprintRates;
 assert.equal(owner.stats.MaxHP,B.finalStat(base.MaxHP,imprint.HPRate||0,0,rates[stars],'MaxHP'));
 assert.equal(owner.stats.Attack,B.finalStat(base.Attack,imprint.AttackRate||0,0,rates[stars],'Attack'));
}
const overridden=structuredClone(plan);overridden.members[0].level=1;overridden.members[0].overrides={MaxHP:10000,Attack:5000};
const overrideSim=new T.Simulation(data,overridden,1),overrideOwner=overrideSim.units[0];
assert.equal(overrideOwner.stats.MaxHP,11000);assert.equal(overrideOwner.stats.Attack,5500);
const absent={...plan,members:plan.members.slice(1)};const noBonus=new T.Simulation(data,absent,1);
assert.ok(noBonus.units.every(u=>u.statuses.every(s=>!s.id.startsWith('Activity'))));
const allEnemies=new T.Simulation(data,{...plan,includeMinion:true,trialFloor:50},1);
assert.deepEqual(allEnemies.units.filter(u=>u.camp===1).map(u=>u.card.id),['MB004_1_C02_SSR_006']);

let combats=0;
for(const imprint of [0,2,5])for(const seed of [1,17,20261021]){
 const p=structuredClone(plan);p.members[0].imprint=imprint;
 const result=T.run(data,p,seed);combats++;assert.equal(result.ok,true,result.error);
 assert.ok(Number.isFinite(result.total));assert.deepEqual(T.run(data,p,seed),result);
 assert.equal(result.enemies[0].id,'MB004_1_C02_SSR_006');assert.ok(result.events.some(e=>e.status==='Ac_AttackStack'));
 const alternate=T.run(data,{...p,trialFloor:50,includeMinion:true},seed);
 assert.deepEqual(alternate,result,'remembered trial settings have no effect on a chronicle battle');
}

if(heat){
 const heatPlan={...structuredClone(plan),chronicleStage:heatID};heatPlan.members[0]=member('C03_SSR_006');
 assert.equal(heat.activityName,'热汗缠绵');assert.equal(heat.sceneNum,'S14');assert.equal(heat.scene.Chapter,'BranchC03_SSR_006');
 assert.deepEqual(heat.enemies.map(e=>e.id),['MB003_2_C03_SSR_006','EM016_2_C03_SSR_006']);
 assert.deepEqual(heat.enemies.map(e=>e.isBoss),[true,false]);
 assert.equal(T.resolveChronicle(data,heatPlan),heat);
 for(let stars=0;stars<=5;stars++){
  const p=structuredClone(heatPlan);p.members[0].level=1;p.members[0].imprint=stars;p.members[0].hpRate=.5;
  const before=JSON.stringify(p),sim=new T.Simulation(data,p,37),players=sim.units.filter(u=>u.camp===0),enemies=sim.units.filter(u=>u.camp===1);
  assert.equal(JSON.stringify(p),before);assert.equal(players[0].level,80);assert.equal(players[0].imprint,stars);
  assert.deepEqual(players.slice(1).map(u=>u.level),[60,60,60]);
  assert.deepEqual(enemies.map(u=>u.card.id),heat.enemies.map(e=>e.id),'chronicle retains its minion even when includeMinion is false');
  assert.deepEqual(['MaxHP','Attack','Defence','Speed'].map(k=>enemies[0].base[k]),[23000,1815,7200,3520]);
  assert.deepEqual(['MaxHP','Attack','Defence','Speed'].map(k=>enemies[1].base[k]),[13125,3342,3300,2310]);
  for(const unit of players){
   const buff=unit.statuses.find(s=>/^ActivityBuff/.test(s.id));assert.ok(buff);assert.equal(buff.source,unit.uid);
   const props=global.GLConfig.nativeStatusProperties({...buff,def:sim.data.statuses[buff.id]}).properties;
   assert.equal(props.AttackFinalRate,Math.fround(rates[stars]));assert.equal(props.HPFinalRate,Math.fround(rates[stars]));
   assert.equal(unit.statuses.filter(s=>s.id==='Activity_Main').length,unit.slot===0?1:0);
   assert.equal(unit.hp,unit.stats.MaxHP*(unit.slot===0?.5:1));
  }
  const owner=players[0],base=owner.nativeBase,imprint=owner.nativeImprintRates;
  assert.equal(owner.stats.MaxHP,B.finalStat(base.MaxHP,imprint.HPRate||0,0,rates[stars],'MaxHP'));
  const passiveAttack=stars>=3?.08:0;
  assert.equal(owner.stats.Attack,B.finalStat(base.Attack,imprint.AttackRate||0,0,rates[stars]+passiveAttack,'Attack'),'heat passive final-rate bonus stacks with the scene final-rate bonus');
 }
 const missing=new T.Simulation(data,{...heatPlan,members:heatPlan.members.slice(1)},1);
 assert.ok(missing.units.every(u=>u.statuses.every(s=>!s.id.startsWith('Activity'))));
 for(const imprint of [0,3,5])for(const seed of [1,17,20261103]){
  const p=structuredClone(heatPlan);p.members[0].imprint=imprint;
  const result=T.run(data,p,seed);combats++;assert.equal(result.ok,true,result.error);assert.ok(Number.isFinite(result.total));
  assert.deepEqual(T.run(data,p,seed),result);assert.deepEqual(result.enemies.map(e=>e.id),heat.enemies.map(e=>e.id));
  assert.deepEqual(T.run(data,{...p,trialFloor:50,includeMinion:true},seed),result);
 }
}

const nostalgiaPlan={...structuredClone(plan),chronicleStage:nostalgiaID};nostalgiaPlan.members[0]=member('C01_SSR_007');
assert.equal(T.resolveChronicle(data,nostalgiaPlan),nostalgia);
for(let stars=0;stars<=5;stars++){
 const p=structuredClone(nostalgiaPlan);p.members[0].level=1;p.members[0].imprint=stars;
 const before=JSON.stringify(p),sim=new T.Simulation(data,p,47),players=sim.units.filter(u=>u.camp===0),enemies=sim.units.filter(u=>u.camp===1);
 assert.equal(JSON.stringify(p),before);assert.equal(players[0].level,80);assert.equal(players[0].imprint,stars);
 assert.deepEqual(players.slice(1).map(u=>u.level),[60,60,60]);
 assert.deepEqual(enemies.map(u=>u.card.id),['MB006_4_C01_SSR_007']);
 assert.deepEqual(['MaxHP','Attack','Defence','Speed'].map(k=>enemies[0].base[k]),[30906,3630,9440,3360]);
 assert.deepEqual(enemies[0].card.ai,['M_S1Att_S2Att']);
 for(const unit of players){
  const buff=unit.statuses.find(s=>/^ActivityBuff/.test(s.id));assert.ok(buff);
  const props=GLConfig.nativeStatusProperties({...buff,def:sim.data.statuses[buff.id]}).properties;
  assert.equal(props.AttackFinalRate,Math.fround(rates[stars]));assert.equal(props.HPFinalRate,Math.fround(rates[stars]));
  assert.equal(unit.statuses.filter(s=>s.id==='Activity_Main').length,unit.slot===0?1:0);
 }
}
for(const imprint of [0,3,5])for(const seed of [1,17,20261117]){
 const p=structuredClone(nostalgiaPlan);p.members[0].imprint=imprint;
 const result=T.run(data,p,seed);combats++;assert.equal(result.ok,true,result.error);assert.ok(Number.isFinite(result.total));
 assert.deepEqual(result.enemies.map(e=>e.id),['MB006_4_C01_SSR_007']);
 assert.ok(result.events.some(e=>e.status==='Ac_AttackStack'));
 assert.deepEqual(T.run(data,p,seed),result);
}

const scarsPlan={...structuredClone(plan),chronicleStage:scarsID};
scarsPlan.members[0]=member('C04_SSR_007');
assert.equal(T.resolveChronicle(data,scarsPlan),scars);
for(let stars=0;stars<=5;stars++){
 const p=structuredClone(scarsPlan);p.members[0].level=1;p.members[0].imprint=stars;
 const sim=new T.Simulation(data,p,53),players=sim.units.filter(u=>u.camp===0),boss=sim.units.find(u=>u.isBoss);
 assert.deepEqual(players.map(u=>u.level),[80,60,60,60]);
 assert.equal(players[0].imprint,stars);
 assert.equal(boss.card.id,'MB001_3_C04_SSR_007');
 assert.deepEqual(['MaxHP','Attack','Defence','Speed'].map(k=>boss.base[k]),[30906,4290,11200,4320]);
 for(const player of players){
  const buff=player.statuses.find(s=>/^ActivityBuff/.test(s.id));assert.ok(buff);
  const props=GLConfig.nativeStatusProperties({...buff,def:sim.data.statuses[buff.id]}).properties;
  assert.equal(props.AttackFinalRate,Math.fround(rates[stars]));
  assert.equal(props.HPFinalRate,Math.fround(rates[stars]));
 }
}
for(const imprint of [0,3,5])for(const seed of [1,17,20261202]){
 const p=structuredClone(scarsPlan);p.members[0].imprint=imprint;
 const result=T.run(data,p,seed);combats++;assert.equal(result.ok,true,result.error);
 assert.ok(Number.isFinite(result.total));
 assert.deepEqual(result.enemies.map(e=>e.id),['MB001_3_C04_SSR_007']);
 assert.ok(result.events.some(e=>e.status==='Ac_AttackStack'));
 assert.deepEqual(T.run(data,p,seed),result);
}

// Boss turn recovery depends on the opposing team's combined debuff count.
const scarsSim=new T.Simulation(data,scarsPlan,17);
const [firstAlly,secondAlly]=scarsSim.units;
const scarBoss=scarsSim.units.find(u=>u.isBoss);
assert.ok(!scarBoss.immuneList.includes('AntiStun'));
const progress=scarBoss.progress;
scarsSim.addStatus(scarBoss,firstAlly,'Poison',2,0,null);
scarsSim.trigger(scarBoss,'AfterRound');
assert.equal(scarBoss.progress,progress);
scarsSim.addStatus(scarBoss,secondAlly,'Poison',2,0,null);
scarsSim.trigger(scarBoss,'AfterRound');
assert.ok(Math.abs(scarBoss.progress-progress-.35)<1e-7);
scarsSim.addStatus(scarBoss,scarBoss,'AddDefence',2,0,null);
scarsSim.addStatus(firstAlly,scarBoss,'Stun',2,0,null);
scarsSim.skillAction({actor:firstAlly,skill:scarsSim.data.skills[firstAlly.normal],selected:scarBoss,main:true,kind:'main'});
assert.ok([firstAlly,secondAlly].every(unit=>unit.statuses.every(s=>s.id!=='Poison')));
assert.ok(scarBoss.statuses.every(s=>s.id!=='AddDefence'));

// Import/export and old presets use the actual page functions.
const stageButton={};
class ChronicleDate extends Date{static now(){return new Date(checkAt).getTime();}}
const tableTimeline={...T,currentChronicle:(data,at=checkAt)=>T.currentChronicle(data,at)};
const context=vm.createContext({Date:ChronicleDate,DATA:data,ASSETS:{},GLTimeline:tableTimeline,GLConfig:{setData(){}},GLCustomUI:{prepareImport:p=>({plan:p,cards:new Map(data.cards.map(c=>[c.id,c]))}),commitImport(){}},document:{querySelector:s=>s==='#chronicle-target'?stageButton:null}});
vm.runInContext(fs.readFileSync(__dirname+'/table_app.js','utf8').replace(/\binit\(\);\s*$/,'')+`
controls=roster=targetPanel=dirty=setTrialMenu=()=>{};
this.importPlan=raw=>{applyPlan(raw);return JSON.parse(JSON.stringify(plan));};
this.targetLabel=targetLabel;this.chroniclePeriod=chroniclePeriod;
this.renderChronicleChoice=renderChronicleChoice;
this.selectTarget=(kind,at)=>({changed:selectEncounterTarget(kind,at),plan:JSON.parse(JSON.stringify(plan))});
`,context);
const imported=context.importPlan(plan);assert.equal(imported.target,'chronicle');assert.equal(imported.chronicleStage,stageID);
assert.equal(context.importPlan(JSON.parse(JSON.stringify(imported))).chronicleStage,stageID);
assert.match(context.targetLabel(imported),/共奏心音/);assert.match(context.chroniclePeriod(stage),/活动开启后/);assert.doesNotMatch(context.chroniclePeriod(stage),/00:00/);
assert.equal(context.importPlan({...plan,target:'dummy'}).target,'dummy');
assert.equal(context.importPlan({...plan,target:'tower50',trialFloor:17}).trialFloor,17);
if(heat){const importedHeat=context.importPlan({...plan,chronicleStage:heatID});assert.equal(importedHeat.chronicleStage,heatID);assert.match(context.targetLabel(importedHeat),/热汗缠绵/);assert.match(context.chroniclePeriod(heat),/活动开启后/);assert.doesNotMatch(context.chroniclePeriod(heat),/00:00/);
 context.importPlan(plan);const switched=context.selectTarget('chronicle','2026-11-04T12:00:00+08:00');assert.equal(switched.changed,true,'点击已选纪事可从历史关卡切至当前关卡');assert.equal(switched.plan.chronicleStage,heatID);assert.equal(switched.plan.target,'chronicle');assert.equal(context.selectTarget('chronicle','2026-11-04T12:00:00+08:00').changed,false,'同一当前纪事保持幂等');
 const replay=context.importPlan(plan);assert.equal(replay.chronicleStage,stageID,'显式历史方案仍保留旧关卡');
}
const importedNostalgia=context.importPlan(nostalgiaPlan);assert.equal(importedNostalgia.chronicleStage,nostalgiaID);
assert.match(context.targetLabel(importedNostalgia),/旧时美好/);assert.match(context.chroniclePeriod(nostalgia),/活动开启后/);
assert.doesNotMatch(context.chroniclePeriod(nostalgia),/00:00/);
context.importPlan({...plan,target:'dummy'});
context.renderChronicleChoice();
assert.equal(stageButton.disabled,false);assert.equal(stageButton.textContent,'旧时美好');
assert.match(stageButton.title,/活动开启后/);assert.doesNotMatch(stageButton.title,/00:00/);
const current=context.selectTarget('chronicle',checkAt);
assert.equal(current.changed,true);assert.equal(current.plan.chronicleStage,nostalgiaID);
assert.equal(context.targetLabel(current.plan),'旧时美好 末关');
assert.equal(context.selectTarget('chronicle',checkAt).changed,false);
const currentScars=context.selectTarget('chronicle','2026-12-02T12:00:00+08:00');
assert.equal(currentScars.plan.chronicleStage,scarsID);
assert.equal(context.targetLabel(currentScars.plan),'吻落旧痕 末关');
assert.equal(context.importPlan(currentScars.plan).chronicleStage,scarsID);
const memory=context.selectTarget('chronicle','2026-12-17T10:00:00+08:00');
assert.equal(memory.plan.chronicleStage,'C02_SSR_007_14');
assert.equal(context.targetLabel(memory.plan),'留年心间 末关');
assert.throws(()=>context.importPlan({...plan,target:'unknown'}),/对手类型/);
console.log(`通过：纪事档期、原始Boss、0～5星场内增益与80级提升、手填覆盖、HP初始化、${combats}组战斗、场景隔离及方案往返。`);
