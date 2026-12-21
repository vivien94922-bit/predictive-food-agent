import test from "node:test";
import assert from "node:assert/strict";
import {demoOrderCommand,addDemoFeedback,feedbackPenalty,rankNearby} from "../agent-logic.mjs";

test("修改數量優先於送出，必須再確認",()=>{
 assert.deepEqual(demoOrderCommand("我要改兩份，改好後送出"),{type:"quantity",quantity:2});
 assert.deepEqual(demoOrderCommand("確認送出"),{type:"confirm"});
 assert.deepEqual(demoOrderCommand("取消"),{type:"cancel"});
 assert.deepEqual(demoOrderCommand("不要確認送出"),{type:"cancel"});
});
test("不滿意降低店家、品項及類別推薦",()=>{
 const order={shop:"海鮮店",item:"海鮮丼",category:"海鮮"};
 const penalties=addDemoFeedback({},order,false);
 assert.equal(feedbackPenalty(penalties,["海鮮店","海鮮丼","海鮮"]),3);
 const shops=["海鮮店","另一店"].map(name=>({name,cuisines:["海鮮"],isDeliveryAvailable:true,rating:4,distanceKm:1}));
 assert.equal(rankNearby(shops,{},200,[],{demoPenalties:penalties})[0].name,"另一店");
 assert.deepEqual(addDemoFeedback({},order,true),{});
});
