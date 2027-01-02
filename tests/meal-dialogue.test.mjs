import test from "node:test";
import assert from "node:assert/strict";
import {mealGreeting,mealPrompt,isSocialGreeting,singleSentence,orderProgressMessage} from "../agent-logic.mjs";
import {chatGemini} from "../src/gemini.mjs";

test("單純問候不誤判為餐點需求",()=>{
 for(const text of ["你好","下午好！","嗨","hello"])assert.equal(isSocialGreeting(text),true);
 for(const text of ["你好，我想喝紅茶","下午好，幫我找午餐","我想吃點心"])assert.equal(isSocialGreeting(text),false);
 assert.equal(mealGreeting(new Date(2026,0,1,15)),"寶寶下午好。");
});

test("訂單進度使用當下動作並區分模擬送出",()=>{
 assert.equal(orderProgressMessage("live"),"寶寶，等我一下，正在送出訂單。");
 assert.equal(orderProgressMessage("simulation"),"寶寶，等我一下，正在模擬送出訂單。");
});

test("餐時提醒只提出一個符合資料的問題",()=>{
 assert.equal(mealPrompt(4),"寶寶，點心時間到了，要幫你找附近營業中的餐點嗎？");
 assert.equal(mealPrompt(2,{rainAtHome:true,suggestion:{shop:"小食堂",label:"熱湯"}}),
  "寶寶，外面下雨了，要看看附近「小食堂」的「熱湯」嗎？");
 for(const index of [0,1,2,3,4])assert.equal((mealPrompt(index).match(/？/g)||[]).length,1);
});

test("Gemini 多句回覆只顯示第一句",async()=>{
 assert.equal(singleSentence("下午好！想吃點什麼嗎？"),"下午好！");
 const result=await chatGemini("你好",[],{key:"test",request:async()=>({ok:true,json:async()=>({
  candidates:[{content:{parts:[{text:JSON.stringify({kind:"chat",reply:"寶寶你好！想找餐點嗎？",query:""})}]}}]
 })})});
 assert.equal(result.reply,"寶寶你好！");
});
