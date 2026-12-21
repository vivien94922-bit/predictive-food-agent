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

test("點心與宵夜有獨立提醒及確認",()=>{
 const schedule=["08:30","12:00","18:00","22:00","15:00"];
 for(const [hour,index] of [[15,4],[22,3]]){
  const now=new Date(2026,11,21,hour,0);
  const decision=reminderDecision({now,times:schedule,closed:{},active:true});
  assert.equal(decision.index,index);
  assert.equal(reminderDecision({now,times:schedule,closed:{[decision.key]:true},active:true}),null);
 }
});
