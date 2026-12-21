import test from "node:test";
import assert from "node:assert/strict";
import {handleRpc,callTool} from "../muse-bridge.mjs";
import {createOrderService} from "../order-service.mjs";
test("MCP lists tools without a submit tool",async()=>{
 const result=await handleRpc({jsonrpc:"2.0",id:1,method:"tools/list"});
 const names=result.result.tools.map(t=>t.name);
 assert.deepEqual(names,["find_shops","find_items","prepare_order","order_status"]);
 assert.equal(await handleRpc({method:"notifications/initialized"}),null);
});
test("prepare tool creates a live quote only and returns review link",async()=>{
 const calls=[];
 const result=await callTool("prepare_order",{channel:"foodpanda",shopCode:"s",shop:"店",item:"小薯",quantity:1,address:"測試地址",payment:"現金"},
 "http://127.0.0.1:3000",async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return {ok:true,json:async()=>({id:"abc",total:100,expiresAt:123})};});
 assert.equal(calls.length,1);
 assert.equal(calls[0].body.mode,"live");
 assert.ok(calls[0].url.endsWith("/api/quotes"));
 assert.equal(result.confirmationUrl,"http://127.0.0.1:3000/?quote=abc");
});
test("quote review does not submit and expires",async()=>{
 let now=1000;
 const service=createOrderService({config:{ORDER_GATEWAY_URL:"https://example.test",ORDER_GATEWAY_CHANNELS:"foodpanda"},clock:()=>now,
  request:async()=>({ok:true,json:async()=>({quoteId:"q",total:100,expiresAt:new Date(10000).toISOString()})})});
 const q=await service.quote({mode:"live",channel:"foodpanda",shopCode:"s",shop:"店",item:"小薯",quantity:1,address:"測試地址",payment:"現金"});
 assert.equal(service.getQuote(q.id).submitted,false);
 now=10001;assert.throws(()=>service.getQuote(q.id),/過期/);
});
