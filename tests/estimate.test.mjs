import test from "node:test";
import assert from "node:assert/strict";
import {estimateMealCost} from "../agent-logic.mjs";

test("估算依品類與數量加上一次外送費",()=>{
 const cost=estimateMealCost("海鮮丼",2);
 assert.deepEqual(cost,{unitLow:180,unitHigh:350,deliveryFee:40,totalLow:400,totalHigh:740});
});
test("使用有效模型估價並拒絕不合理數值",()=>{
 assert.deepEqual(estimateMealCost("紅茶",2,{unitLow:30,unitHigh:50,deliveryFee:25}),
  {unitLow:30,unitHigh:50,deliveryFee:25,totalLow:85,totalHigh:125});
 assert.equal(estimateMealCost("紅茶",1,{unitLow:100,unitHigh:10,deliveryFee:-1}).deliveryFee,40);
});
