import test from "node:test";
import assert from "node:assert/strict";
import {createMuseQuoteClient, resolveMuseBridgeRoot} from "../muse-quote-client.mjs";
const key="x".repeat(64);
const id="46b8c7b0-a174-4a31-a734-e70defede01c";
test("Render 主網址為使用者指定，且支援尾端斜線",()=>{
 assert.equal(resolveMuseBridgeRoot("https://team-alpha.onrender.com/"),"https://team-alpha.onrender.com/api/muse/");
 assert.equal(resolveMuseBridgeRoot("https://team-beta.onrender.com"),"https://team-beta.onrender.com/api/muse/");
});
test("拒絕不安全的 URL、非 Render 主機、帳密、路徑及查詢",()=>{
 for(const url of [undefined,"","http://example.onrender.com","https://example.onrender.com.evil.test","https://example.onrender.com@evil.test","https://user:pass@example.onrender.com","https://example.onrender.com/api/muse","https://example.onrender.com?x=1","https://example.onrender.com#","https://example.onrender.com:443","https://127.0.0.1"]){
   assert.equal(resolveMuseBridgeRoot(url),null);
 }
});
test("無網址或 URL 無效時不向任何預設帳號傳送金鑰或任務",async()=>{
 for(const MUSE_BRIDGE_URL of [undefined,"https://evil.test"]){
  let attempts=0;
  const client=createMuseQuoteClient({config:{MUSE_BRIDGE_URL,WEBSITE_API_KEY:key},request:async()=>{attempts++;throw Error("unexpected");}});
  assert.equal(client.enabled,false);
  await assert.rejects(client.get(id),e=>e.status===503);
  assert.equal(attempts,0);
 }
});
test("三種任務在兩個獨立部署之間使用各自的 URL、金鑰且禁止轉址",async()=>{
 for(const [host,websiteKey] of [["team-alpha","a".repeat(64)],["team-beta","b".repeat(64)]]){
  for(const [kind,path,type] of [["search","search-requests","search_only"],["quote","quote-requests","quote_only"],["cart","cart-preview-requests","cart_preview"]]){
   let called=0;
   const client=createMuseQuoteClient({kind,config:{MUSE_BRIDGE_URL:"https://"+host+".onrender.com",WEBSITE_API_KEY:websiteKey},request:async(url,opts)=>{
    called++;
    assert.equal(url,"https://"+host+".onrender.com/api/muse/"+path+"/"+id);
    assert.equal(opts.headers.Authorization,"Bearer "+websiteKey);
    assert.equal(opts.redirect,"error");
    return new Response(JSON.stringify({success:true,request:{requestId:id,type,status:"pending"}}),{status:200});
   }});
   assert.equal(client.enabled,true);
   await client.get(id);
   assert.equal(called,1);
  }
 }
});
