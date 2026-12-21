import test from "node:test";
import assert from "node:assert/strict";
import {interpretGemini,geminiPublicMenu} from "../src/gemini.mjs";

test("Gemini 解析飲食需求",async()=>{
 const result=await interpretGemini("我很渴",{key:"test",request:async()=>({
  ok:true,json:async()=>({candidates:[{content:{parts:[{text:'{"query":"飲料","budget":null}'}]}}]})
 })});
 assert.equal(result.query,"飲料");
 assert.equal(result.model,"gemini");
});
test("Gemini 公開菜單只保留有搜尋來源的結果",async()=>{
 const result=await geminiPublicMenu("測試店",{key:"test",request:async()=>({
  ok:true,json:async()=>({candidates:[{content:{parts:[{text:'[{"name":"紅茶","price":30},{"name":"未知","price":40}]'}]},
   groundingMetadata:{groundingChunks:[{web:{uri:"https://example.com/menu"}}],
    groundingSupports:[{segment:{text:"紅茶"},groundingChunkIndices:[0]}]}}]})
 })});
 assert.deepEqual(result.items,[{name:"紅茶",price:30,source:"https://example.com/menu"}]);
});
