import test from "node:test";
import assert from "node:assert/strict";
import {createMuseQuoteClient} from "../muse-quote-client.mjs";
import {createApp} from "../server.mjs";
import {museChatRequest} from "../muse-chat.mjs";
const id="46b8c7b0-a174-4a31-a734-e70defede01c";
const body={requestId:id,shop:"測試店",item:"測試餐點",quantity:1,address:"測試公共地址",consent:true,cartConsent:true};
const row={requestId:id,type:"cart_preview",status:"pending"};
test("網站建立獨立 cart-preview，需本次明確同意",async()=>{
 let calls=0;
 const client=createMuseQuoteClient({kind:"cart",config:{MUSE_BRIDGE_URL:"https://example-team.onrender.com",WEBSITE_API_KEY:"a".repeat(32)},request:async(url,opts)=>{
   calls++;assert.match(url,/cart-preview-requests$/);assert.deepEqual(JSON.parse(opts.body),body);
   return new Response(JSON.stringify({success:true,request:row}),{status:201});
 }});
 await assert.rejects(client.create({...body,cartConsent:false}),e=>e.status===400);
 assert.equal((await client.create(body)).data.request.type,"cart_preview");assert.equal(calls,1);
});
test("本機只轉發建立與查詢，不能領取或下單",async t=>{
 const s=createApp({museCart:{enabled:true,create:async()=>({status:201,data:{success:true,request:row}}),get:async()=>({status:200,data:{success:true,request:row}})}});
 await new Promise(r=>s.listen(0,"127.0.0.1",r));t.after(()=>s.close());
 const url="http://127.0.0.1:"+s.address().port,headers={"X-Muse-Quote":"1","Content-Type":"application/json"};
 assert.equal((await fetch(url+"/api/muse-cart-preview/config")).status,403);
 assert.equal((await fetch(url+"/api/muse-cart-preview",{headers,method:"POST",body:JSON.stringify(body)})).status,201);
 assert.equal((await fetch(url+"/api/muse-cart-preview/"+id+"/claim",{headers,method:"POST",body:"{}"})).status,404);
 assert.equal((await fetch(url+"/api/muse-cart-preview/"+id,{headers})).status,200);
});
test("瀏覽器 cart API 不提供正式下單",async()=>{
 await assert.rejects(museChatRequest("order"),/不支援/);
 const result=await museChatRequest("cart","",body,async(url,opts)=>{
   assert.equal(url,"/api/muse-cart-preview");assert.equal(opts.method,"POST");
   return new Response(JSON.stringify({success:true,request:row}),{status:201});
 });
 assert.equal(result.request.type,"cart_preview");
});
