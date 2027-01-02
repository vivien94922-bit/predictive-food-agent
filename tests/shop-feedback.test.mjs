import test from "node:test";
import assert from "node:assert/strict";
import {mealFeedback,isDeliveredStatus,updateDemoPenalties,updateShopPreference,
 rebuildShopPreferences,shopPreferenceScore,compareShopPreference,rankNearby} from "../agent-logic.mjs";

test("美味評分必須是整數且改善建議可留空",()=>{
 assert.deepEqual(mealFeedback(4,"  太鹹  "),{rating:4,detail:"太鹹"});
 assert.deepEqual(mealFeedback(5),{rating:5,detail:""});
 for(const n of [0,6,2.5,NaN])assert.throws(()=>mealFeedback(n));
 assert.throws(()=>mealFeedback(3,"字".repeat(501)));
});

test("送達狀態才邀請回饋",()=>{
 for(const s of ["模擬已送達","已送達","delivered"])assert.equal(isDeliveredStatus(s),true);
 for(const s of ["外送中","尚未送達","not delivered","已取消","失敗"])assert.equal(isDeliveredStatus(s),false);
});

test("每筆評分累積店家權重，修改時扣除舊評分",()=>{
 const shop={shop:"小食堂",channel:"foodpanda",item:"飯"};
 let weights=updateShopPreference({},shop,undefined,5);
 weights=updateShopPreference(weights,shop,undefined,4);
 assert.ok(shopPreferenceScore(weights,shop.shop,shop.channel)>0);
 weights=updateShopPreference(weights,shop,5,1);
 assert.equal(shopPreferenceScore(weights,shop.shop,shop.channel),-0.5);
 const rebuilt=rebuildShopPreferences([{...shop,feedback:{rating:1}},{...shop,feedback:{rating:4}}]);
 assert.deepEqual(weights,rebuilt);
});

test("推薦先比較店家權重，再比較距離",()=>{
 const preferred={shop:"遠店",channel:"foodpanda"};
 const weights=updateShopPreference({},preferred,undefined,5);
 const shops=[{name:"近店",channel:"foodpanda",distanceKm:0.1,rating:5,isDeliveryAvailable:true},
  {name:"遠店",channel:"foodpanda",distanceKm:5,rating:2,isDeliveryAvailable:true},
  {name:"中店",channel:"foodpanda",distanceKm:1,rating:1,isDeliveryAvailable:true}];
 assert.deepEqual(rankNearby(shops,{},200,[],{shopPreferences:weights,contextTerms:["近店"]}).map(s=>s.name),
  ["遠店","近店","中店"]);
 assert.ok(compareShopPreference(shops[1],shops[0],weights)<0);
});

test("修改模擬回饋不重複扣分",()=>{
 const record={shop:"小食堂",item:"飯",category:"飯"};
 const low=updateDemoPenalties({},record,undefined,1);
 assert.deepEqual(low,{"小食堂":1,"飯":1});
 assert.deepEqual(updateDemoPenalties(low,record,1,2),low);
 assert.deepEqual(updateDemoPenalties(low,record,1,5),{});
});
