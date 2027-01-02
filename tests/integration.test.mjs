import test from "node:test";
import assert from "node:assert/strict";
import {createApp} from "../server.mjs";
import {selectMenuItems} from "../menu-service.mjs";
import {createOrderService} from "../order-service.mjs";
import {evaluateAlarm,classifyEvent} from "../src/alarm.mjs";
import {recordFeedback} from "../src/learning.mjs";
import {addDemoFeedback,rankNearby,parseCalendar} from "../agent-logic.mjs";

const item=(name,shop,price,distanceKm,ingredients=[])=>({
 name,shop,shopCode:shop,channel:"foodpanda",price,distanceKm,ingredients,
 tags:["咖哩"],available:true
});
const catalog=[
 item("花生咖哩","花生店",70,0.1,["花生"]),
 item("牛肉咖哩","牛肉店",70,0.2,["牛肉"]),
 item("豪華咖哩","豪華店",250,0.3),
 item("蔬菜咖哩","測試甲店",80,1),
 item("雞肉咖哩","測試乙店",90,2)
];
const requestData={lat:24.95,lon:121.24,budget:100,hard:["花生"],disliked:["牛肉"]};
async function withServer(options,run){
 const server=createApp(options);
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const base="http://127.0.0.1:"+server.address().port;
 const get=path=>fetch(base+path);
 const post=(path,body)=>fetch(base+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 try{await run({get,post});}finally{await new Promise(r=>server.close(r));}
}

test("F: HTTP integration from reminder through filtered recommendation, simulated order, feedback and next ranking",async()=>{
 let clock=0;
 let gatewayCalls=0;
 const orderService=createOrderService({
  config:{ENABLE_ORDER_SIMULATION:"1"},clock:()=>clock,
  request:async()=>{gatewayCalls++;throw Error("Unexpected live request");}
 });
 const fixtureMenu=async options=>({status:"connected",items:selectMenuItems(catalog,options)});
 await withServer({menuSearch:fixtureMenu,orders:orderService},async({get,post})=>{
  const now=new Date(2026,11,21,12,0);
  const reminder=evaluateAlarm({times:["08:30","12:00","18:00","22:00","15:00"],closed:{},active:true},now);
  assert.equal(reminder.index,1);
  assert.equal(evaluateAlarm({times:["08:30","12:00","18:00","22:00","15:00"],closed:{[reminder.key]:true},active:true},now),null);
  const result=await (await post("/api/agent/plan",{...requestData,text:"想吃咖哩，預算100元"})).json();
  assert.equal(result.sourceStatus,"connected");
  assert.deepEqual(result.candidates.map(x=>x.name),["蔬菜咖哩","雞肉咖哩"]);
  assert.equal(result.draft,null);
  const search=await (await post("/api/menu/search",{...requestData,query:"咖哩",popular:false})).json();
  assert.deepEqual(search.items.map(x=>x.name),result.candidates.map(x=>x.name));
  const selected=result.candidates[0];
  const quoteRes=await post("/api/quotes",{channel:selected.channel,shopCode:selected.shopCode,
   shop:selected.shop,item:selected.name,quantity:1,address:"測試地址",payment:"現金",mode:"simulation"});
  assert.equal(quoteRes.status,200);
  const quote=await quoteRes.json();
  assert.equal((await post("/api/orders",{quoteId:quote.id,confirmed:false})).status,400);
  assert.equal((await get("/api/orders/"+quote.id)).status,400);
  const order=await (await post("/api/orders",{quoteId:quote.id,confirmed:true})).json();
  assert.equal(order.mode,"simulation");
  assert.equal((await (await post("/api/orders",{quoteId:quote.id,confirmed:true})).json()).id,order.id);
  clock=30000;
  assert.equal((await (await get("/api/orders/"+order.id)).json()).status,"模擬已送達");
  const shops=result.candidates.map(x=>({name:x.shop,cuisines:["咖哩"],isDeliveryAvailable:true,
   distanceKm:1,rating:4.5}));
  const profile=recordFeedback({},order.item,{rating:1});
  assert.equal(profile.weights[order.item],-2);
  assert.ok(profile.feedback[0].date);
  const penalties=addDemoFeedback({}, {shop:order.shop,item:order.item,category:"咖哩"},false);
  assert.equal(rankNearby(shops,{},100,[],{demoPenalties:penalties})[0].name,"測試乙店");
  assert.equal(gatewayCalls,0);
 });
});

test("F: unavailable menu returns no candidates or draft; explicit fallback state",async()=>{
 for(const failingMenu of [async()=>({status:"not_configured",items:[]}),async()=>{throw Error("gateway unavailable");}]){
  await withServer({menuSearch:failingMenu},async({post})=>{
   const data=await (await post("/api/agent/plan",{...requestData,text:"想吃咖哩"})).json();
   assert.ok(["not_configured","unavailable"].includes(data.sourceStatus));
   assert.deepEqual(data.candidates,[]);
   assert.equal(data.draft,null);
  });
 }
});

test("F: server health and all frontend module routes work; missing or blank location rejected",async()=>{
 await withServer({},async({get})=>{
  for(const path of ["/","/agent.mjs","/agent-logic.mjs","/src/handoff.mjs","/src/alarm.mjs","/src/learning.mjs","/src/nutrition.mjs","/src/fda-nutrition.json","/muse-chat.mjs","/muse-quote-ui.mjs","/styles.css"]){
   assert.equal((await get(path)).status,200,path);
  }
  const health=await (await get("/api/health")).json();
  assert.equal(health.status,"ok");
  assert.ok(["configured","not_configured","disabled"].includes(health.services.gemini));
  for(const path of ["/api/shops","/api/shops?lat=&lon=121","/api/shops?lat=25&lon=%20","/api/shops?lat=91&lon=121"]){
   assert.equal((await get(path)).status,400,path);
  }
 });
});


test("F: calendar import routes B busy events to actual reminder decision",()=>{
 const events=parseCalendar("BEGIN:VEVENT\nUID:exam\nDTSTART:20261221T130000\nSUMMARY:期末考\nEND:VEVENT",classifyEvent);
 assert.equal(events.length,1);
 assert.equal(evaluateAlarm({events,times:[],active:true},new Date(2026,11,21,12,30)).type,"busy");
 assert.equal(evaluateAlarm({events,times:[],active:true,seen:{[events[0].id]:true}},new Date(2026,11,21,12,30)),null);
});
