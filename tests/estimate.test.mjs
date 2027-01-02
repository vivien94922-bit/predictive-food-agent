import test from "node:test";
import assert from "node:assert/strict";
import {estimateMealCost,mealCostBreakdown} from "../agent-logic.mjs";

test("估算依品類與數量加上一次外送費",()=>{
 const cost=estimateMealCost("海鮮丼",2);
 assert.deepEqual(cost,{unitLow:180,unitHigh:350,deliveryFee:40,totalLow:400,totalHigh:740});
});
test("使用有效模型估價並拒絕不合理數值",()=>{
 assert.deepEqual(estimateMealCost("紅茶",2,{unitLow:30,unitHigh:50,deliveryFee:25}),
  {unitLow:30,unitHigh:50,deliveryFee:25,totalLow:85,totalHigh:125});
 assert.equal(estimateMealCost("紅茶",1,{unitLow:100,unitHigh:10,deliveryFee:-1}).deliveryFee,40);
});

test("公開單價的明細依數量計算，外送費只加一次",()=>{
 const cost=mealCostBreakdown("海鮮丼",2,{unitLow:100,unitHigh:200,deliveryFee:35},160);
 assert.equal(cost.subtotalLow,320);
 assert.equal(cost.subtotalHigh,320);
 assert.equal(cost.deliveryFee,35);
 assert.equal(cost.totalLow,355);
 assert.equal(cost.totalHigh,355);
});

test("無公開價格時保留小計與總額範圍",()=>{
 const cost=mealCostBreakdown("海鮮丼",2);
 assert.equal(cost.subtotalLow,360);
 assert.equal(cost.subtotalHigh,700);
 assert.equal(cost.totalLow,400);
 assert.equal(cost.totalHigh,740);
});
