import test from "node:test";
import assert from "node:assert/strict";
import {createOrderService} from "../order-service.mjs";
const input={channel:"foodpanda",shopCode:"test",shop:"測試店",item:"小薯",quantity:1,address:"測試地址",payment:"現金",mode:"simulation"};
test("simulation requires confirmation and progresses without platform calls",async()=>{
 let now=1000;
 const service=createOrderService({config:{ENABLE_ORDER_SIMULATION:"1"},clock:()=>now,request:()=>{throw Error("unexpected network");}});
 const q=await service.quote(input);
 await assert.rejects(service.submit(q.id,false),/確認/);
 const order=await service.submit(q.id,true);
 assert.equal(order.mode,"simulation");
 assert.equal((await service.submit(q.id,true)).id,order.id);
 now+=31000;
 assert.equal((await service.status(order.id)).status,"模擬已送達");
});
test("live orders require an explicitly configured channel",async()=>{
 const service=createOrderService({config:{}});
 await assert.rejects(service.quote({...input,mode:"live"}),/授權/);
 await assert.rejects(service.quote({...input,quantity:0}),/確認/);
});
test("expired quotes cannot be submitted",async()=>{
 let now=1000;const service=createOrderService({config:{ENABLE_ORDER_SIMULATION:"1"},clock:()=>now});
 const q=await service.quote(input);now+=300001;
 await assert.rejects(service.submit(q.id,true),/過期/);
});
test("authorized gateway receives confirmed quote and idempotency key",async()=>{
 const calls=[];
 const service=createOrderService({config:{ORDER_GATEWAY_URL:"https://example.test",ORDER_GATEWAY_CHANNELS:"foodpanda"},clock:()=>1000,
 request:async(url,options)=>{calls.push({url,body:options.body&&JSON.parse(options.body)});return {ok:true,json:async()=>url.endsWith("/quotes")?{quoteId:"q1",total:100,expiresAt:new Date(60000).toISOString()}:{orderId:"o1",status:"已送出"}};}});
 const q=await service.quote({...input,mode:"live"});
 const order=await service.submit(q.id,true);
 assert.equal(order.externalId,"o1");
 assert.equal(calls[1].body.quoteId,"q1");
 assert.equal(calls[1].body.idempotencyKey,q.id);
});


test("simulation is disabled by default",async()=>{
 const service=createOrderService({config:{}});
 await assert.rejects(service.quote(input),/未開啟模擬/);
});
