import test from "node:test";
import assert from "node:assert/strict";
import {parseIntent} from "../src/conversation.mjs";
import {runAgent} from "../src/agent.mjs";
import {recordFeedback} from "../src/learning.mjs";
import {evaluateAlarm} from "../src/alarm.mjs";
import {interpretWithTool} from "../src/llm-tools.mjs";

test("解析限制並保留多輪預算",()=>{
 const first=parseIntent("想吃咖哩，預算 200 元，不要花生");
 assert.ok(first.hard.includes("花生"));
 assert.equal(parseIntent("預算 150 元",first).budget,150);
});
test("口語口渴需求導向飲料，明確飲品優先",()=>{
 for(const text of ["他很渴","我有點渴","嘴巴好乾","喉嚨好乾"]){
  assert.equal(parseIntent(text).category,"飲料");
 }
 assert.equal(parseIntent("我很渴，想喝紅茶").query,"紅茶");
});
test("代理過濾禁忌並只建立待確認草稿",async()=>{
 const item={name:"咖哩飯",shop:"測試店",shopCode:"test",channel:"foodpanda",price:120,available:true};
 const result=await runAgent({text:"想吃咖哩，預算 200 元",search:async()=>[item],
  details:{quantity:1,address:"測試地址",payment:"測試"}});
 assert.equal(result.candidates.length,1);
 assert.equal(result.draft.submitted,false);
 assert.equal(result.trace.length,3);
});
test("工具失敗不產生訂單",async()=>{
 const result=await runAgent({text:"想吃飯",search:async()=>{throw Error("逾時");}});
 assert.equal(result.status,"工具執行失敗");
 assert.equal(result.draft,null);
});
test("負面回饋降低偏好",()=>{
 assert.equal(recordFeedback({},"咖哩",{rating:1}).weights["咖哩"],-2);
});
test("鬧鐘共用餐時規則",()=>{
 assert.equal(evaluateAlarm({times:["08:30","12:00","18:00","22:00","15:00"],closed:{},active:true},
  new Date(2026,11,21,15,0)).index,4);
});
test("模型工具回應經格式驗證",async()=>{
 const result=await interpretWithTool("想吃豆花",{key:"test",request:async()=>({
  ok:true,json:async()=>({choices:[{message:{tool_calls:[{function:{name:"parseUserIntent",arguments:'{"query":"豆花"}'}}]}}]})
 })});
 assert.equal(result.query,"豆花");
 await assert.rejects(()=>interpretWithTool("測試",{key:"test",request:async()=>({ok:false})}));
});
