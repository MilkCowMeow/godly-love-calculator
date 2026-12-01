'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const data=JSON.parse(fs.readFileSync(__dirname+'/catalog_data.json','utf8'));
const nodes=new Map();
const node=selector=>{if(!nodes.has(selector))nodes.set(selector,{innerHTML:'',textContent:'',value:'',checked:false,focus(){},addEventListener(){}});return nodes.get(selector);};
const context=vm.createContext({DATA:data,ASSETS:new Proxy({}, {get:(_,key)=> 'qa-image:'+String(key)}),document:{querySelector:node,querySelectorAll:()=>[]}});
const source=fs.readFileSync(__dirname+'/catalog_app.js','utf8');
vm.runInContext(source.replace(/window\.addEventListener\('hashchange',route\);route\(\);\s*$/,'')+'\nthis.ui={renderCard,renderEvent,renderProfiles,renderEvents,renderCards,renderCardResults,state,group,statusName,upcomingReleaseHTML,eventStatusBadge,currentActivityLinks,dateFor,esc,labelCard,eventName,rewards,commodityName,commodityPrice,commodityRewards};',context);
const {ui}=context;
function readable(where){const html=node('#main').innerHTML;assert.ok(html.length>200,where);assert.doesNotMatch(html,/\bundefined\b|\bNaN\b|\bInfinity\b|T_Skill_Description_|状态说明未获取/,where);return html;}
for(const card of data.cards){
 ui.renderCard(card.id);
 const html=readable(card.id);
 assert.ok(html.includes('<h1>'+ui.esc(ui.labelCard(card))+'</h1>'),card.id+' title');
 for(const skill of card.skills){assert.ok(html.includes(ui.esc(skill.id)),card.id+' '+skill.id);assert.ok(html.includes(ui.esc(skill.description).replace(/\n/g,'<br>')),card.id+'完整技能正文 '+skill.id);}
 if(card.art)assert.ok(html.includes('src="qa-image:'+card.art+'"'),card.id+'详情使用本卡全图');else assert.match(html,/卡图未获取/);
 for(const kind of ['elementIcon','jobIcon'])assert.ok(html.includes('src="qa-image:'+card[kind]+'"'),card.id+'属性定位图形');
 for(const id of card.statusIds){const glossary=data.glossary.find(g=>g.id===id);assert.ok(html.includes(ui.esc(glossary.name)),card.id+'词条名 '+id);assert.ok(html.includes(ui.esc(glossary.description).replace(/\n/g,'<br>')),card.id+'词条全文 '+id);}
 assert.ok(html.includes('累计属性加成'),card.id+' growth');
}
for(const event of data.events){
 ui.renderEvent(event.id);const html=readable(event.id);
 assert.ok(html.includes('<h1>'+ui.esc(ui.eventName(event))+'</h1>'),event.id+'活动标题');
 if(event.art)assert.ok(html.includes('src="qa-image:'+event.art+'"'),event.id+'活动全图');
 for(const scene of event.scenes){assert.equal(scene.chapter,event.id,event.id+'关卡只按Chapter直接归属');assert.ok(html.includes(ui.esc(scene.id)),event.id+'关卡 '+scene.id);}
 if(['SignIn','SummonPickUp'].includes(event.type))assert.equal(event.scenes.length,0,event.id+'不得挂入同卡纪事关卡');
 for(const commodity of event.commodities.filter(r=>r.Price||r.Price2||r.Cost||r.Drops||r.ItemID)){
  assert.ok(html.includes(ui.esc(ui.commodityName(commodity))),event.id+'商品可读名称');
  if(commodity.ItemID)assert.ok(html.includes(ui.esc(data.items[commodity.ItemID]||commodity.ItemID)+' × '+ui.esc(commodity.ItemCount||'—')),commodity.ID+'直接物品奖励');
  if(commodity.Price2&&commodity.PriceItemID2)assert.ok(html.includes(ui.esc(commodity.Price2)+' '+ui.esc(data.items[commodity.PriceItemID2]||commodity.PriceItemID2)),commodity.ID+'第二币种价格');
  if(commodity.Drops&&(data.drops[commodity.Drops]||[]).some(r=>r.Group))assert.ok(html.includes('随机候选'),commodity.ID+'组内候选不得被渲染成并列必得奖励');
 }
 for(const [,,target]of html.matchAll(/href="#(card|event)\/([^"#]+)"/g))assert.ok(data.cards.some(c=>c.id===target)||data.events.some(e=>e.id===target),event.id+'关联目标 '+target);
}
// 与真实数据分离的期望样本：三种商品发放形式、第二价格和互斥候选语义。
data.items.__QA_DIRECT='测试称号';data.items.__QA_COIN1='测试币一';data.items.__QA_COIN2='测试币二';
data.items.__QA_A='测试候选甲';data.items.__QA_B='测试候选乙';data.dropLabels={...(data.dropLabels||{}),__QA_POOL_LABEL:'测试SSR候选池'};
data.drops.__QA_FIXED=[{TagString:'__QA_A',MinItemCount:'2',MaxItemCount:'2',Rate:'1',Group:'',GroupWeight:''}];
data.drops.__QA_RANDOM=[{TagString:'__QA_A',MinItemCount:'1',MaxItemCount:'1',Rate:'1',Group:'__QA_GROUP',GroupWeight:'.25'},{TagString:'__QA_TAG_POOL',ShowRateName:'__QA_POOL_LABEL',MinItemCount:'1',MaxItemCount:'1',Rate:'',Group:'__QA_GROUP',GroupWeight:'.75'}];
assert.equal(ui.commodityRewards({ItemID:'__QA_DIRECT',ItemCount:'3'}),'测试称号 × 3');
assert.equal(ui.commodityRewards({Drops:'__QA_FIXED'}),'测试候选甲 × 2');
assert.equal(ui.commodityRewards({ItemID:'__QA_DIRECT',ItemCount:'1',Drops:'__QA_FIXED'}),'测试称号 × 1；测试候选甲 × 2');
const random=ui.rewards('__QA_RANDOM');assert.match(random,/随机候选/);assert.match(random,/权重 \.25/);assert.match(random,/权重 \.75/);assert.match(random,/测试SSR候选池/);assert.doesNotMatch(random,/全部获得|必得/);
assert.equal(ui.commodityName({displayName:'客户端中文商品名',ID:'InternalCommodityID'}),'客户端中文商品名');
const prices=ui.commodityPrice({Price:'1',PriceItemID:'__QA_COIN1',Price2:'2',PriceItemID2:'__QA_COIN2',CurrencyIDs:'__QA_COIN1~__QA_COIN2'});
assert.match(prices,/1 测试币一/);assert.match(prices,/2 测试币二/);assert.doesNotMatch(prices,/合计|二选一|同时支付/,'费用配置保留原字段，未推定组合支付规则');
ui.renderProfiles();readable('profiles');
if(data.checkedAt==='2026-10-31'){
 const stage=data.events.find(e=>e.id==='ActivitySummonC01_SSR_001'),rain=data.events.find(e=>e.id==='ActivitySummonC03_SSR_001');
 assert.equal(ui.dateFor(stage),'2026.10.27 活动开启后 — 11.10 05:00');
 assert.match(ui.dateFor(rain),/10\.27 05:00（已结束）/);
 const links=ui.currentActivityLinks();assert.match(links,/#event\/ActivitySummonC01_SSR_001/);assert.doesNotMatch(links,/#event\/ActivitySummonC03_SSR_001/);
 ui.renderEvents();const html=readable('20261031-current-events');
 const callout=html.match(/<div class="callout">([\s\S]*?)<\/div>/)[1];
 assert.match(callout,/舞台新星/);assert.doesNotMatch(callout,/雨中细吻/);
 ui.renderEvent(stage.id);assert.match(readable('20261031-stage-pickup'),/11\.10 05:00/);
}
if(data.checkedAt==='2026-11-11'){
 const previous=data.events.find(e=>e.id==='ActivitySummonC01_SSR_001'),active=data.events.find(e=>e.id==='ActivitySummonC02_SSR_001');
 assert.equal(ui.dateFor(previous),'2026.10.27 活动开启后 — 11.10 05:00（已结束）');
 assert.equal(ui.dateFor(active),'2026.11.10 活动开启后 — 11.24 05:00');
 const links=ui.currentActivityLinks();assert.match(links,/#event\/ActivitySummonC02_SSR_001/);assert.doesNotMatch(links,/#event\/ActivitySummonC01_SSR_001/);
 ui.renderEvent(active.id);const html=readable('20261111-current-pickup');
 assert.match(html,/护你无惧 限时心选/);assert.match(html,/11\.24 05:00/);assert.match(html,/news\.html\?id=3701/);assert.match(html,/50%概率/);
}
// 公告驱动的预告使用真实路由和既有数据，旧快照省略可选字段时继续可读。
function releaseFixture(snapshot){
 const elements=new Map(),element=key=>{if(!elements.has(key))elements.set(key,{innerHTML:'',textContent:'',value:'',checked:false,focus(){},addEventListener(){}});return elements.get(key);};
 const sandbox=vm.createContext({DATA:snapshot,ASSETS:new Proxy({}, {get:(_,key)=>'qa-image:'+String(key)}),document:{querySelector:element,querySelectorAll:()=>[]}});
 vm.runInContext(source.replace(/window\.addEventListener\('hashchange',route\);route\(\);\s*$/,'')+'\nthis.ui={renderCard,renderEvent,renderCards,renderEvents,renderCardResults,state,group,statusName,upcomingReleaseHTML,eventStatusBadge};',sandbox);
 return {ui:sandbox.ui,html:()=>element('#main').innerHTML,element};
}
const announced=structuredClone(data);
const announcedIds=['C01_SSR_004','C01_SSR_005'],announcedEvent='BranchC04_SSR_007';
announced.upcomingRelease={date:'2026-12-01',announcementId:'news_3727',cardIds:announcedIds,chronicleEventId:announcedEvent,highlights:['两张SSR加入常规心选与神界寻觅。','限时纪事开放。','要点包含 <标签> & 数字 12/1']};
announced.notices=announced.notices.filter(n=>n.id!=='news_3727').concat({id:'news_3727',url:'https://game.ero-labs.global/zh/news.html?id=3727',text:'维护后新增常规心选羁绊与限时纪事。',summaryOnly:true});
for(const id of announcedIds)Object.assign(announced.cards.find(c=>c.id===id),{availability:'future_announced',plannedRelease:'预计12月1日维护后加入常规心选与神界寻觅。'});
Object.assign(announced.events.find(e=>e.id===announcedEvent),{status:'future',officialId:'news_3727',officialDates:'2026.12.01 维护后开放'});
const preview=releaseFixture(announced),noticeMarkup=preview.ui.upcomingReleaseHTML();
assert.match(noticeMarkup,/12\/1更新预告/);
assert.match(noticeMarkup,/<section class="callout release-preview" aria-labelledby="release-preview-title">/);
for(const id of announcedIds)assert.ok(noticeMarkup.includes('href="#card/'+id+'"'),id+'SSR预告链接');
assert.ok(noticeMarkup.includes('href="#event/'+announcedEvent+'"'),'纪事预告链接');
assert.match(noticeMarkup,/href="https:\/\/game\.ero-labs\.global\/zh\/news\.html\?id=3727" target="_blank" rel="noopener"/);
assert.match(noticeMarkup,/<li>两张SSR加入常规心选与神界寻觅。<\/li>/);
assert.match(noticeMarkup,/&lt;标签&gt; &amp; 数字 12\/1/);
assert.doesNotMatch(noticeMarkup,/<标签>|\bundefined\b|\bNaN\b/);
preview.ui.renderCards();assert.match(preview.html(),/12\/1更新预告/,'首页可见预告');
preview.ui.renderEvents();assert.match(preview.html(),/12\/1更新预告/,'活动索引可见预告');
for(const id of announcedIds){
 const c=announced.cards.find(c=>c.id===id);
 assert.equal(preview.ui.group(c),'future');assert.equal(preview.ui.statusName(c),'已公告待开放');
 preview.ui.renderCard(id);assert.match(preview.html(),/已公告待开放/);assert.match(preview.html(),/class="small-note planned-release">上线安排<br>预计12月1日维护后加入常规心选与神界寻觅。/);
 preview.ui.state.status='future';preview.ui.state.q=id;preview.ui.renderCardResults();assert.ok(preview.element('#results').innerHTML.includes('href="#card/'+id+'"'),id+'未来筛选保留已公告羁绊');
}
const preinstalled={...announced.cards[0],id:'QA_PREINSTALLED',availability:'future_client'};
assert.equal(preview.ui.group(preinstalled),'future');assert.equal(preview.ui.statusName(preinstalled),'未来预置');
preview.ui.renderEvent(announcedEvent);assert.match(preview.html(),/badge future">已公告待开放/);assert.match(preview.html(),/<summary>公告要点<\/summary>/);assert.doesNotMatch(preview.html(),/<summary>官方公告全文<\/summary>/);
announced.notices.find(n=>n.id==='news_3727').summaryOnly=false;
preview.ui.renderEvent(announcedEvent);assert.match(preview.html(),/<summary>官方公告全文<\/summary>/,'旧公告全文标签保持');
assert.equal(preview.ui.eventStatusBadge({}), '','旧活动无status时不增添推定状态');
assert.match(preview.ui.eventStatusBadge({status:'current'}),/badge current">公告已开放/);
assert.match(preview.ui.eventStatusBadge({status:'past'}),/往期活动/);
const legacy=structuredClone(data);delete legacy.upcomingRelease;
for(const c of legacy.cards)delete c.plannedRelease;
const compatible=releaseFixture(legacy);
assert.equal(compatible.ui.upcomingReleaseHTML(),'');
compatible.ui.renderCards();assert.doesNotMatch(compatible.html(),/release-preview/);
compatible.ui.renderEvents();assert.doesNotMatch(compatible.html(),/release-preview/);
compatible.ui.renderCard(announcedIds[0]);assert.doesNotMatch(compatible.html(),/class="small-note planned-release"/);
if(data.checkedAt==='2026-11-28'){
 assert.ok(data.upcomingRelease,'11月28日数据含已核实更新预告');
 assert.equal(data.upcomingRelease.date,'2026-12-01');
 assert.equal(data.upcomingRelease.announcementId,'news_3727');
 assert.deepEqual(data.upcomingRelease.cardIds,announcedIds);
 assert.equal(data.upcomingRelease.chronicleEventId,announcedEvent);
 const releaseHTML=ui.upcomingReleaseHTML();
 assert.match(releaseHTML,/12\/1更新预告/);assert.match(releaseHTML,/news\.html\?id=3727/);
 for(const id of announcedIds){const card=data.cards.find(c=>c.id===id);assert.equal(card.availability,'future_announced');assert.ok(card.plannedRelease);ui.renderCard(id);assert.match(readable(id),/已公告待开放/);assert.ok(readable(id).includes(ui.esc(card.plannedRelease).replace(/\n/g,'<br>')));}
 const event=data.events.find(e=>e.id===announcedEvent);assert.equal(event.status,'future');
 ui.renderEvent(announcedEvent);const html=readable(announcedEvent);assert.match(html,/已公告待开放/);assert.match(html,/<summary>公告要点<\/summary>/);
 ui.renderCards();assert.match(readable('20261128-home-release'),/12\/1更新预告/);
 ui.renderEvents();assert.match(readable('20261128-events-release'),/12\/1更新预告/);
}
console.log('通过：更新预告、公告待开放羁绊、未来筛选、活动状态、摘要标签及旧快照兼容。');
console.log(`通过：${data.cards.length}张卡牌详情、${data.events.length}项活动详情及角色档案全部真实渲染函数无异常，卡名、技能引用、成长表和正文标记检查通过。`);
