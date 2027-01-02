import test from "node:test";
import assert from "node:assert/strict";
import {orderSteps,orderStatusProgress,orderIconPaths} from "../src/order-progress.mjs";

test("模擬及平台狀態對應進度與圖示",()=>{
 for(const [status,index] of [["待執行",0],["模擬商家接單",1],["模擬製作中",1],
  ["模擬外送中",2],["out for delivery",2],["模擬已送達",3],["delivered",3]]){
  assert.deepEqual(orderStatusProgress(status),{kind:"progress",index});
 }
 for(const step of orderSteps)assert.ok(orderIconPaths[step.icon]);
});

test("取消、失敗及未知狀態不顯示已送達",()=>{
 for(const [status,kind] of [["已取消","cancelled"],["failed","failed"],["尚未送達","unknown"],
  ["not delivered","unknown"],["平台處理結果未知","unknown"]]){
  assert.deepEqual(orderStatusProgress(status),{kind,index:-1});
 }
});
