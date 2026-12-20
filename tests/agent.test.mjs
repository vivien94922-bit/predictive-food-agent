import test from "node:test";
import assert from "node:assert/strict";
import {intentOf,rankNearby,makeRequest,learnFeedback} from "../agent-logic.mjs";
test("recognizes compound drinks and budget",()=>{
 assert.deepEqual(intentOf("想喝波霸紅茶拿鐵，預算 180 元"),{category:"飲料",brand:"",budget:180});
});
test("brand and availability are respected",()=>{
 const shops=[{name:"星巴克",cuisines:["咖啡"],isDeliveryAvailable:true,distanceKm:1},{name:"其他咖啡",cuisines:["咖啡"],isDeliveryAvailable:true},{name:"星巴克停業",cuisines:["咖啡"],isDeliveryAvailable:true,isTemporaryClosed:true}];
 assert.deepEqual(rankNearby(shops,{category:"飲料",brand:"星巴克"}).map(s=>s.name),["星巴克"]);
});
test("request requires confirmation and remains unsubmitted",()=>{
 const draft={shop:"店",item:"餐",address:"地址",payment:"現金",total:180};
 assert.throws(()=>makeRequest(draft,false));
 assert.equal(makeRequest(draft,true).submitted,false);
});
test("negative feedback is retained",()=>{
 assert.equal(learnFeedback({shop:"店"},{rating:1,again:"否"}).preference,"降低此品項推薦");
});
