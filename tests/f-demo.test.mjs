import test from "node:test";
import assert from "node:assert/strict";
import {createApp} from "../server.mjs";
import {searchDemoMenu,demoContext} from "../src/demo-fixtures.mjs";
import {recordFeedback} from "../src/learning.mjs";

test("F offline demo uses labeled C fixture, budget and restrictions, no invented popularity",()=>{
 const r=searchDemoMenu({query:"咖哩",budget:100,hard:["雞肉"],popular:true});
 assert.equal(r.isTestData,true);
 assert.deepEqual(r.items.map(x=>x.name),["蔬菜咖哩飯"]);
 assert.equal(r.items[0].dataSource,"test");
 assert.equal(r.items[0].orderCount,null);
 assert.deepEqual(searchDemoMenu({shopCode:"demo-b",channel:"foodpanda",budget:100}).items,[]);
});
test("F offline demo full HTTP journey, rejects real orders and cloud actions",async()=>{
 let now=1000,externalCalls=0;
 const fail=async()=>{externalCalls++;throw Error("No external calls in demo");};
 const app=createApp({demoMode:true,demoClock:()=>now,nearby:fail,interpretRequest:fail,menuSearch:fail});
 await new Promise(r=>app.listen(0,"127.0.0.1",r));
 const base="http://127.0.0.1:"+app.address().port;
 const get=path=>fetch(base+path);
 const post=(path,data,headers={})=>fetch(base+path,{method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify(data)});
 try{
  assert.equal((await(await get("/api/demo/info")).json()).enabled,true);
  assert.equal((await(await get("/api/health")).json()).demo,true);
  assert.equal((await(await get("/api/ai/status")).json()).demo,true);
  assert.equal((await(await post("/api/chat",{text:"推薦"})).json()).status,"not_configured");
  assert.equal((await(await post("/api/interpret",{text:"想吃咖哩"})).json()).model,"local");
  const shops=await(await get("/api/shops?lat=25&lon=121")).json();
  assert.ok(shops.shops.every(x=>x.dataSource==="test"));
  const params={lat:demoContext.lat,lon:demoContext.lon,budget:100,hard:[],disliked:[],liked:[]};
  const plan=await(await post("/api/agent/plan",{...params,text:"想吃咖哩"})).json();
  assert.equal(plan.candidates.length,2);
  assert.equal(plan.draft,null);
  const selected=plan.candidates[0];
  const data={channel:selected.channel,shopCode:selected.shopCode,shop:selected.shop,item:selected.name,quantity:1,address:demoContext.address,payment:"現金",mode:"simulation"};
  assert.equal((await post("/api/quotes",{...data,mode:"live"})).status,400);
  assert.equal((await post("/api/quotes",{...data,item:"未提供的品項"})).status,400);
  const quote=await(await post("/api/quotes",data)).json();
  assert.equal(quote.total,80);
  assert.equal((await post("/api/orders",{quoteId:quote.id,confirmed:false})).status,400);
  const order=await(await post("/api/orders",{quoteId:quote.id,confirmed:true})).json();
  assert.equal(order.mode,"simulation");
  now+=31000;
  assert.equal((await(await get("/api/orders/"+order.id)).json()).status,"模擬已送達");
  assert.equal(recordFeedback({},order.item,{rating:1}).weights[order.item],-2);
  assert.equal((await post("/api/muse-search",{},{ "X-Muse-Quote":"1"})).status,503);
  assert.equal(externalCalls,0);
 }finally{await new Promise(r=>app.close(r));}
});
test("F normal launch never silently enables demo fixtures",async()=>{
 const app=createApp();
 await new Promise(r=>app.listen(0,"127.0.0.1",r));
 try{assert.deepEqual(await(await fetch("http://127.0.0.1:"+app.address().port+"/api/demo/info")).json(),{enabled:false});}
 finally{await new Promise(r=>app.close(r));}
});
