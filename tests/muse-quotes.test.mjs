import test from "node:test";
import assert from "node:assert/strict";
import {createMuseQuoteClient,isLocalQuoteRequest} from "../muse-quote-client.mjs";
import {createApp} from "../server.mjs";
const id="46b8c7b0-a174-4a31-a734-e70defede01c";
const input={requestId:id,shop:"測試店名",item:"測試品項",quantity:1,address:"公開測試地址",consent:true};
const row={requestId:id,type:"quote_only",status:"pending",payload:{shop:input.shop,item:input.item,quantity:1,address:input.address}};
const key="a".repeat(32);
const response=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
test("網站後端使用專用金鑰與已設定 Render API",async()=>{
 let calls=[];
 const client=createMuseQuoteClient({config:{MUSE_BRIDGE_URL:"https://example-team.onrender.com",WEBSITE_API_KEY:key},request:async(url,opts)=>{
    calls.push([url,opts]);return response({success:true,request:row},opts.method==="POST"?201:200);
 }});
 assert.equal((await client.create(input)).status,201);
 assert.equal((await client.get(id)).data.request.status,"pending");
 assert.equal(calls[0][0],"https://example-team.onrender.com/api/muse/quote-requests");
 assert.equal(calls[0][1].headers.Authorization,"Bearer "+key);
 assert.equal(calls[0][1].redirect,"error");
 assert.deepEqual(JSON.parse(calls[0][1].body),input);
 assert.equal(calls[1][1].method,"GET");
});
test("禁止無金鑰、無同意、錯誤數量、額外欄位",async()=>{
 const request=async()=>{throw Error("不應傳送");};
 const disabled=createMuseQuoteClient({config:{},request});
 await assert.rejects(disabled.create(input),e=>e.status===503);
 const client=createMuseQuoteClient({config:{MUSE_BRIDGE_URL:"https://example-team.onrender.com",WEBSITE_API_KEY:key},request});
 for(const data of [{...input,consent:false},{...input,quantity:21},{...input,payment:"信用卡"},{...input,address:"  "}]){
   await assert.rejects(client.create(data),e=>e.status===400);
 }
});
test("逾時不自動重送",async()=>{
 let count=0;
 const client=createMuseQuoteClient({config:{MUSE_BRIDGE_URL:"https://example-team.onrender.com",WEBSITE_API_KEY:key},request:async()=>{count++;throw Error("network");}});
 await assert.rejects(client.create(input),e=>e.status===503);
 assert.equal(count,1);
});
test("不接受錯誤 requestId 或假訂單類型",async()=>{
 for(const bad of [{...row,requestId:"a8c90b52-ef76-4dcc-9eb0-4bcb92a83001"},{...row,type:"live_order"}]){
 const client=createMuseQuoteClient({config:{MUSE_BRIDGE_URL:"https://example-team.onrender.com",WEBSITE_API_KEY:key},request:async()=>response({success:true,request:bad})});
 await assert.rejects(client.create(input),e=>e.status===502);
 }
});
test("本機路由拒絕第三方來源及無專用 header",()=>{
 assert.equal(isLocalQuoteRequest({headers:{host:"localhost:3000","x-muse-quote":"1",origin:"http://localhost:3000"}}),true);
 assert.equal(isLocalQuoteRequest({headers:{host:"localhost:3000","x-muse-quote":"1",origin:"https://other.test"}}),false);
 assert.equal(isLocalQuoteRequest({headers:{host:"localhost:3000"}}),false);
});
test("實際本機 HTTP 報價 API 不呼叫下單服務",async t=>{
 const calls=[];
 const s=createApp({museQuotes:{enabled:true,create:async data=>{calls.push(data);return {status:201,data:{success:true,request:row}};},
  get:async requestId=>({status:200,data:{success:true,request:{...row,requestId,status:"completed"}}})}});
 await new Promise(resolve=>s.listen(0,"127.0.0.1",resolve));t.after(()=>s.close());
 const url="http://127.0.0.1:"+s.address().port;
 const headers={"X-Muse-Quote":"1","Content-Type":"application/json"};
 assert.equal((await fetch(url+"/api/muse-quotes/config")).status,403);
 assert.equal((await fetch(url+"/api/muse-quotes/config",{headers})).status,200);
 const made=await fetch(url+"/api/muse-quotes",{method:"POST",headers,body:JSON.stringify(input)});
 assert.equal(made.status,201);assert.equal(calls.length,1);
 const polled=await fetch(url+"/api/muse-quotes/"+id,{headers});
 assert.equal((await polled.json()).request.status,"completed");
 const html=await(await fetch(url)).text();assert.match(html,/muse-quote-dialog/);
 assert.equal((await fetch(url+"/muse-quote-client.mjs")).status,404);
 assert.equal((await fetch(url+"/muse-quote-ui.mjs")).status,200);
 assert.equal((await fetch(url+"/api/muse-quotes",{method:"POST",headers,body:"{"})).status,400);
});
