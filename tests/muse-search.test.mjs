import test from "node:test";
import assert from "node:assert/strict";
import {createMuseQuoteClient} from "../muse-quote-client.mjs";
import {createApp} from "../server.mjs";
import {museChatRequest} from "../muse-chat.mjs";
const id="46b8c7b0-a174-4a31-a734-e70defede01c";
const body={requestId:id,query:"飯糰",budget:200,address:"測試公開地址",consent:true};
const row={requestId:id,type:"search_only",status:"pending",payload:{query:body.query,budget:200,address:body.address}};
test("網站查餐點走 search-requests 並以網站金鑰認證",async()=>{
 let called=0;
 const client=createMuseQuoteClient({kind:"search",config:{MUSE_BRIDGE_URL:"https://example-team.onrender.com",WEBSITE_API_KEY:"a".repeat(32)},request:async(url,opts)=>{
  called++;assert.match(url,/search-requests$/);assert.equal(opts.headers.Authorization,"Bearer "+"a".repeat(32));assert.deepEqual(JSON.parse(opts.body),body);
  return new Response(JSON.stringify({success:true,request:row}),{status:201});
 }});
 assert.equal((await client.create(body)).data.request.type,"search_only");
 await assert.rejects(client.create({...body,consent:false}),e=>e.status===400);
 assert.equal(called,1);
});
test("本機搜尋 API 只接受本機要求，網站可讀回狀態",async t=>{
 const s=createApp({museSearch:{enabled:true,create:async v=>({status:201,data:{success:true,request:{...row,requestId:v.requestId}}}),get:async()=>({status:200,data:{success:true,request:{...row,status:"completed"}}})}});
 await new Promise(r=>s.listen(0,"127.0.0.1",r));t.after(()=>s.close());
 const url="http://127.0.0.1:"+s.address().port;
 const headers={"X-Muse-Quote":"1","Content-Type":"application/json"};
 assert.equal((await fetch(url+"/api/muse-search/config")).status,403);
 assert.equal((await(await fetch(url+"/api/muse-search/config",{headers})).json()).enabled,true);
 assert.equal((await fetch(url+"/api/muse-search",{method:"POST",headers,body:JSON.stringify(body)})).status,201);
 assert.equal((await(await fetch(url+"/api/muse-search/"+id,{headers})).json()).request.status,"completed");
 assert.equal((await fetch(url+"/muse-chat.mjs")).status,200);
});
test("聊天程式只可路由搜尋及報價 API，不能走下單 API",async()=>{
 await assert.rejects(museChatRequest("order"),/不支援/);
 const data=await museChatRequest("search","/config",undefined,async(url,opts)=>{
  assert.equal(url,"/api/muse-search/config");assert.equal(opts.headers["X-Muse-Quote"],"1");
  return new Response(JSON.stringify({enabled:true}));
 });
 assert.equal(data.enabled,true);
});
