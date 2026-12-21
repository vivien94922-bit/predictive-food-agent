import test from "node:test";
import assert from "node:assert/strict";
import {lookupPublicMenu} from "../src/public-menu.mjs";

test("未設定模型時不產生價格",async()=>{
 assert.deepEqual(await lookupPublicMenu("測試店",{key:""}),{status:"not_configured",items:[]});
});
test("查詢失敗回傳可辨識的原因",async()=>{
 assert.equal((await lookupPublicMenu("測試店",{key:"test",request:async()=>({ok:false,status:429})})).status,"rate_limited");
 assert.equal((await lookupPublicMenu("測試店",{key:"test",request:async()=>{throw Error();}})).status,"network_error");
});
test("只回傳有引用來源的公開參考價",async()=>{
 const source="https://example.com/menu";
 const rows=[{name:"雞肉串",price:80,source},{name:"未知",price:99,source:"https://example.com/other"}];
 const result=await lookupPublicMenu("測試店",{key:"test",request:async()=>({ok:true,json:async()=>({
  output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(rows),
   annotations:[{type:"url_citation",url:source}]}]}]
 })})});
 assert.deepEqual(result.items,[rows[0]]);
});
