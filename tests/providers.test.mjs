import test from "node:test";
import assert from "node:assert/strict";
import {collectProviders,uberFromGateway,normalizePartnerShops,normalizeShopName,compareShopsAcrossPlatforms} from "../providers.mjs";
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
test("address is kept when present and null when missing or invalid",()=>{
 const [withAddress]=normalizePartnerShops({shops:[{...shop,address:" 台北市信義區松壽路1號 "}]},"foodpanda");
 assert.equal(withAddress.address,"台北市信義區松壽路1號");
 const [missing]=normalizePartnerShops({shops:[shop]},"foodpanda");
 assert.equal(missing.address,null);
 const [invalid]=normalizePartnerShops({shops:[{...shop,address:123}]},"foodpanda");
 assert.equal(invalid.address,null);
});
test("simulated shops are labelled test, unlabelled stay unknown",()=>{
 const [sim]=normalizePartnerShops({shops:[{...shop,isTestData:true}]},"foodpanda");
 assert.equal(sim.dataSource,"test");
 assert.equal(sim.dataSourceLabel,"測試資料");
 const [plain]=normalizePartnerShops({shops:[shop]},"foodpanda");
 assert.equal(plain.dataSource,"unknown");
 assert.equal(plain.dataSourceLabel,"來源未標示（非即時確認）");
});
test("missing or invalid cuisines defaults to empty array without dropping shop",()=>{
 const [noCuisine]=normalizePartnerShops({shops:[{code:"c1",name:"無菜系店",isDeliveryAvailable:true}]},"Uber Eats");
 assert.equal(noCuisine.name,"無菜系店");
 assert.deepEqual(noCuisine.cuisines,[]);
});
test("normalizeShopName strips branch suffixes conservatively",()=>{
 assert.equal(normalizeShopName("麵屋 千雲（台北信義101店）"),normalizeShopName("麵屋千雲"));
 assert.equal(normalizeShopName("麥當勞-信義店"),normalizeShopName("麥當勞"));
 assert.notEqual(normalizeShopName("50嵐信義店"),normalizeShopName("50嵐"));
});
const pandaShop={...shop,code:"p1",name:"麥當勞（信義店）",address:"台北市信義區1號",deliveryFee:29,minOrderAmount:100,distanceKm:0.8,dataSource:"real"};
const uberShop={...shop,code:"u1",name:"麥當勞",address:"台北市信義區1號",deliveryFee:49,minOrderAmount:80,distanceKm:0.9,rating:4.7,dataSource:"real"};
test("compareShopsAcrossPlatforms pairs the same shop across platforms",()=>{
 const shops=[...normalizePartnerShops({shops:[pandaShop]},"foodpanda"),
  ...normalizePartnerShops({shops:[uberShop]},"Uber Eats")];
 const [cmp]=compareShopsAcrossPlatforms(shops);
 assert.equal(cmp.comparable,true);
 assert.equal(cmp.offers.length,2);
 assert.equal(cmp.cheapestDeliveryFeeChannel,"foodpanda");
 assert.equal(cmp.cheapestMinOrderChannel,"Uber Eats");
 assert.equal(cmp.deliveryFeeDifference,20);
 assert.equal(cmp.offers[0].address,"台北市信義區1號");
});
test("tied fees do not claim a single cheapest channel",()=>{
 const shops=[...normalizePartnerShops({shops:[{...pandaShop,deliveryFee:30,minOrderAmount:100}]},"foodpanda"),
  ...normalizePartnerShops({shops:[{...uberShop,deliveryFee:30,minOrderAmount:100}]},"Uber Eats")];
 const [cmp]=compareShopsAcrossPlatforms(shops);
 assert.equal(cmp.comparable,true);
 assert.equal(cmp.cheapestDeliveryFeeChannel,null);
 assert.equal(cmp.cheapestMinOrderChannel,null);
 assert.equal(cmp.deliveryFeeDifference,0);
});
test("test or unlabelled shops are not compared for fee conclusions",()=>{
 const mixed=[...normalizePartnerShops({shops:[pandaShop]},"foodpanda"),
  ...normalizePartnerShops({shops:[{...uberShop,dataSource:"test"}]},"Uber Eats")];
 const [cmpMixed]=compareShopsAcrossPlatforms(mixed);
 assert.equal(cmpMixed.comparable,false);
 assert.equal(cmpMixed.cheapestDeliveryFeeChannel,null);
 assert.equal(cmpMixed.cheapestMinOrderChannel,null);
 assert.equal(cmpMixed.deliveryFeeDifference,null);
 const unlabelled=[...normalizePartnerShops({shops:[{...pandaShop,dataSource:undefined}]},"foodpanda"),
  ...normalizePartnerShops({shops:[{...uberShop,dataSource:undefined}]},"Uber Eats")];
 assert.equal(compareShopsAcrossPlatforms(unlabelled)[0].comparable,false);
});
test("unmatched shops are not forced into a comparison",()=>{
 const shops=normalizePartnerShops({shops:[pandaShop,{...shop,code:"x",name:"別家店"}]},"foodpanda");
 assert.deepEqual(compareShopsAcrossPlatforms(shops),[]);
 assert.deepEqual(compareShopsAcrossPlatforms(null),[]);
});
test("unknown delivery fee means no cheapest claim",()=>{
 const shops=[...normalizePartnerShops({shops:[{...pandaShop,deliveryFee:null}]},"foodpanda"),
  ...normalizePartnerShops({shops:[uberShop]},"Uber Eats")];
 const [cmp]=compareShopsAcrossPlatforms(shops);
 assert.equal(cmp.cheapestDeliveryFeeChannel,null);
 assert.equal(cmp.deliveryFeeDifference,null);
 assert.equal(cmp.cheapestMinOrderChannel,"Uber Eats");
});
test("uberFromGateway handles failure modes and stamps real source",async()=>{
 await assert.rejects(()=>uberFromGateway(25,121,{UBER_EATS_DATA_URL:"http://example.com/shops"}),/HTTPS/);
 await assert.rejects(()=>uberFromGateway(25,121,{UBER_EATS_DATA_URL:"https://example.com/shops"},async()=>({ok:false,status:500})),/無法使用/);
 await assert.rejects(()=>uberFromGateway(25,121,{UBER_EATS_DATA_URL:"https://example.com/shops"},async()=>({ok:true,json:async()=>({shops:null})})),/資料格式錯誤/);
 const res=await uberFromGateway(25,121,{UBER_EATS_DATA_URL:"https://example.com/shops"},async()=>({
  ok:true,json:async()=>({shops:[shop],fetchedAt:"2026-12-30T00:00:00Z"})}));
 assert.equal(res.status,"connected");
 assert.equal(res.fetchedAt,"2026-12-30T00:00:00Z");
 assert.equal(res.shops[0].dataSource,"real");
 assert.equal(res.shops[0].dataSourceLabel,"平台資料");
});
test("collectProviders handles both sources failing or returning empty",async()=>{
 const failed=await collectProviders(25,121,{foodpanda:async()=>{throw Error("fp");},uber:async()=>{throw Error("ue");}});
 assert.deepEqual(failed.shops,[]);
 assert.deepEqual(failed.comparisons,[]);
 assert.deepEqual(failed.sources,{foodpanda:"unavailable",uberEats:"unavailable"});
 const empty=await collectProviders(25,121,{foodpanda:async()=>({shops:[]}),uber:async()=>({status:"connected",shops:[]})});
 assert.deepEqual(empty.shops,[]);
 assert.deepEqual(empty.comparisons,[]);
});
test("collectProviders requests widened foodpanda limit by default",async()=>{
 let receivedLimit=null;
 await collectProviders(25,121,{
  foodpanda:async(_lat,_lon,limit)=>{receivedLimit=limit;return {shops:[]};},
  uber:async()=>({status:"not_configured",shops:[]})});
 assert.equal(receivedLimit,480);
});
test("collectProviders includes cross-platform comparisons",async()=>{
 const result=await collectProviders(25,121,{
  foodpanda:async()=>({shops:[pandaShop]}),
  uber:async()=>({status:"connected",shops:normalizePartnerShops({shops:[uberShop]},"Uber Eats")})});
 assert.equal(result.comparisons.length,1);
 assert.equal(result.comparisons[0].comparable,true);
 assert.equal(result.shops[0].dataSource,"real");
 assert.equal(result.shops[0].dataSourceLabel,"平台資料");
});
