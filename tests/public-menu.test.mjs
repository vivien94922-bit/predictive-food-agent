import test from "node:test";
import assert from "node:assert/strict";
import {lookupPublicMenu} from "../src/public-menu.mjs";
import {publicReferenceChoices} from "../agent-logic.mjs";

test("公開參考最多顯示三項並保留來源",()=>{
 const items=Array.from({length:5},(_,i)=>({name:"品項"+i,price:10+i,source:"https://example.com/"+i}));
 assert.equal(publicReferenceChoices([...items,{name:"未知",price:10}]).length,3);
 assert.deepEqual(publicReferenceChoices([{name:"無來源",price:10}]),[]);
});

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

test("指定品項查詢只接受名稱與價格都有搜尋來源的結果",async()=>{
 let prompt="";
 const result=await lookupPublicMenu("測試店",{item:"紅茶",geminiKey:"test",key:"",request:async(_url,opts)=>{
  prompt=JSON.parse(opts.body).contents[0].parts[0].text;
  return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify([
   {name:"紅茶",price:30},{name:"奶茶",price:50},{name:"紅茶大杯",price:99}
  ])}]},groundingMetadata:{groundingChunks:[{web:{uri:"https://example.com/menu"}}],
   groundingSupports:[{segment:{text:'"紅茶","price":30'},groundingChunkIndices:[0]},
    {segment:{text:'"紅茶大杯","price":99'},groundingChunkIndices:[]}]}}]})};
 }});
 assert.match(prompt,/Foodpanda/);
 assert.match(prompt,/Uber Eats/);
 assert.deepEqual(result.items,[{name:"紅茶",price:30,source:"https://example.com/menu"}]);
});

test("指定品項搜尋失敗時回報原因",async()=>{
 const result=await lookupPublicMenu("測試店",{item:"紅茶",geminiKey:"test",key:"",
  request:async()=>({ok:false,status:429})});
 assert.equal(result.status,"rate_limited");
});
