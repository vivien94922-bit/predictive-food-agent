import test from "node:test";
import assert from "node:assert/strict";
import {collectProviders,uberFromGateway,normalizePartnerShops} from "../providers.mjs";
const shop={code:"a",name:"測試店",cuisines:["甜點"],isDeliveryAvailable:true,distanceKm:1,rating:4.5};
test("combines independent sources with channel labels",async()=>{
 const result=await collectProviders(25,121,{foodpanda:async()=>({shops:[shop]}),uber:async()=>({status:"connected",shops:normalizePartnerShops({shops:[{...shop,code:"b"}]},"Uber Eats")})});
 assert.deepEqual(result.shops.map(s=>s.channel),["foodpanda","Uber Eats"]);
});
test("unconfigured or failed source does not invent shops",async()=>{
 assert.equal((await uberFromGateway(25,121,{})).status,"not_configured");
 const result=await collectProviders(25,121,{foodpanda:async()=>({shops:[shop]}),uber:async()=>{throw Error();}});
 assert.equal(result.sources.uberEats,"unavailable");
 assert.equal(result.shops.length,1);
});
test("closed shops are excluded",()=>{
 assert.equal(normalizePartnerShops({shops:[{...shop,isTemporaryClosed:true}]},"Uber Eats").length,0);
});
