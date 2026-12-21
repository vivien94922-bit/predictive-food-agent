import test from "node:test";
import assert from "node:assert/strict";
import {mealWindow,reminderDecision} from "../agent-logic.mjs";

const times=["08:30","12:00","18:00","22:00"];
test("用餐提醒在指定時間開始，不提前半小時",()=>{
 for(const [hour,minute,index] of [[8,30,0],[12,0,1],[18,0,2]]){
  const at=new Date(2026,11,21,hour,minute);
  assert.equal(mealWindow(new Date(at.getTime()-60000),times),null);
  assert.equal(reminderDecision({now:at,times,closed:{},active:true}).index,index);
 }
});
test("確認該餐後停止，其他餐仍可提醒",()=>{
 const now=new Date(2026,11,21,8,30);
 const key=mealWindow(now,times).key;
 assert.equal(reminderDecision({now,times,closed:{[key]:true},active:true}),null);
 assert.equal(reminderDecision({now:new Date(2026,11,21,12),times,closed:{[key]:true},active:true}).index,1);
});
