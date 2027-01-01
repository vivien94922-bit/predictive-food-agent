import test from "node:test";
import assert from "node:assert/strict";
import {interpretGemini,geminiPublicMenu,chatGemini,checkGemini,geminiModel} from "../src/gemini.mjs";

test("Gemini 模型支援環境設定",()=>{
 const previous=process.env.GEMINI_MODEL;
 try{process.env.GEMINI_MODEL="test-model";assert.equal(geminiModel(),"test-model");}
 finally{if(previous===undefined)delete process.env.GEMINI_MODEL;else process.env.GEMINI_MODEL=previous;}
});

test("Gemini 狀態區分未設定、連線成功與額度限制",async()=>{
 assert.equal((await checkGemini({key:""})).status,"not_configured");
 const request=async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:'{"ok":true}'}]}}]})});
 assert.equal((await checkGemini({key:"test",request})).status,"connected");
 assert.equal((await checkGemini({key:"test",request:async()=>({ok:false,status:429})})).status,"rate_limited");
});

test("Gemini 對話使用前文並回傳搜尋意圖",async()=>{
 let prompt="";
 const result=await chatGemini("想喝無糖的",[{role:"user",text:"我很渴"}],{
  key:"test",request:async(url,options)=>{
   prompt=JSON.parse(options.body).contents[0].parts[0].text;
   return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({
    kind:"food",reply:"幫你找無糖飲料。",query:"無糖飲料"
   })}]}}]})};
  }
 });
 assert.match(prompt,/我很渴/);
 assert.equal(result.kind,"food");
 assert.equal(result.query,"無糖飲料");
});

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
test("Gemini 公開菜單清理平台店號並容錯擷取 JSON 陣列",async()=>{
 let sentPrompt="";
 const result=await geminiPublicMenu("麥當勞 (S338 中壢環中東店)",{key:"test",request:async(_url,options)=>{
  sentPrompt=JSON.parse(options.body).contents[0].parts[0].text;
  return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'以下是公開參考價：\n```json\n[{"name":"大麥克","price":75}]\n```'}]},
   groundingMetadata:{groundingChunks:[{web:{uri:"https://example.com/mcd"}}],
    groundingSupports:[{segment:{text:"大麥克"},groundingChunkIndices:[0]}]}}]})};
 }});
 assert.doesNotMatch(sentPrompt,/S338/);
 assert.match(sentPrompt,/麥當勞（中壢環中東店）/);
 assert.deepEqual(result.items,[{name:"大麥克",price:75,source:"https://example.com/mcd"}]);
});
