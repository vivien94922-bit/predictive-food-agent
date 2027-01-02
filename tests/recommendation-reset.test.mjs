import test from "node:test";
import assert from "node:assert/strict";
import {isGeneralRecommendation,intentOf,rankNearby,distinctShops} from "../agent-logic.mjs";

test("一般推薦不沿用飲料條件，明確品項仍保留查詢",()=>{
 for(const text of ["推薦","幫我推薦","推薦一下"])assert.equal(isGeneralRecommendation(text),true);
 assert.equal(isGeneralRecommendation("我想吃焗烤"),false);
 assert.equal(intentOf("我想吃焗烤").query,"焗烤");
 const shops=[
  {name:"飲料店",cuisines:["飲料"],distanceKm:0.5,isDeliveryAvailable:true},
  {name:"焗烤店",cuisines:["焗烤"],distanceKm:1,isDeliveryAvailable:true},
  {name:"便當店",cuisines:["便當"],distanceKm:2,isDeliveryAvailable:true},
  {name:"休息店",cuisines:["焗烤"],isDeliveryAvailable:false}
 ];
 assert.equal(rankNearby(shops,{},200).length,3);
 assert.deepEqual(rankNearby(shops,intentOf("我想吃焗烤"),200).map(s=>s.name),["焗烤店"]);
});

test("同一店家多個品項或通路只占一個推薦位置",()=>{
 assert.deepEqual(distinctShops([{shop:"A"},{shop:"A"},{shop:"B"},{shop:"C"},{shop:"D"}],x=>x.shop)
  .map(x=>x.shop),["A","B","C"]);
});
