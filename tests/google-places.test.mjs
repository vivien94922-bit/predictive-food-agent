import test from "node:test";
import assert from "node:assert/strict";
import {createGooglePlaces,normalizeGooglePlaces,googleErrorStatus} from "../src/google-places.mjs";
import {intentOf,rankNearby,shopMatchStrength} from "../agent-logic.mjs";

const place=(name,lat,lon,extra={})=>({displayName:{text:name},location:{latitude:lat,longitude:lon},
 businessStatus:"OPERATIONAL",formattedAddress:"桃園市中壢區",googleMapsUri:"https://maps.google.com/?cid=123",...extra});
test("Google 店家保留營業及外送資訊，排除不符品項、永久停業與遠處店家",()=>{
 const rows=[place("光禾雞蛋糕",24.95,121.241,{takeout:true,delivery:false,currentOpeningHours:{openNow:true}}),
  place("花果好日雞蛋糕",24.951,121.24,{currentOpeningHours:{openNow:false}}),
  place("熊豆花",24.95,121.24),place("舊雞蛋糕",24.95,121.24,{businessStatus:"CLOSED_PERMANENTLY"}),
  place("遠方雞蛋糕",25.1,121.24)];
 const items=normalizeGooglePlaces(rows,24.95,121.24,"雞蛋糕");
 assert.deepEqual(items.map(p=>p.name),["光禾雞蛋糕","花果好日雞蛋糕"]);
 assert.equal(items[0].delivery,false);assert.equal(items[0].openNow,true);assert.equal(items[1].openNow,false);
});

test("冰淇淋店名不必含冰淇淋，依具體店家類型比對",()=>{
 const rows=[place("天下奇冰中原創始店",24.95,121.241,{types:["ice_cream_shop"]}),
  place("丸冰 maru's ice",24.951,121.24,{types:["ice_cream_shop"]}),
  place("甜緣豆花",24.95,121.24,{types:["dessert_shop"]})];
 const items=normalizeGooglePlaces(rows,24.95,121.24,"冰淇淋");
 assert.deepEqual(items.map(p=>p.name),["天下奇冰中原創始店","丸冰 maru's ice","甜緣豆花"]);
 assert.equal(items[0].matchBasis,"place_type");
 assert.equal(items[2].matchBasis,"search_result");
 const shops=[{name:"天下奇冰",cuisines:["冰品飲料店"],isDeliveryAvailable:true},
  {name:"熊豆花",cuisines:["甜點"],isDeliveryAvailable:true}];
 assert.equal(shopMatchStrength(shops[0],"冰淇淋"),2);
 assert.deepEqual(rankNearby(shops,intentOf("我想吃冰淇淋")).map(s=>s.name),["天下奇冰"]);
});

test("Google 以餐點搜尋不同店名，保留未確認供應的餐飲候選",()=>{
 const rows=[place("阿明小吃",24.95,121.24,{types:["restaurant","food"]}),
  place("草莓蛋糕工作室",24.95,121.241,{types:["bakery"]}),
  place("街角寵物店",24.95,121.24,{types:["pet_store"]})];
 const found=normalizeGooglePlaces(rows,24.95,121.24,"草莓蛋糕");
 assert.deepEqual(found.map(p=>[p.name,p.matchBasis]),[["草莓蛋糕工作室","name"],["阿明小吃","search_result"]]);
});
test("Google 錯誤只回傳安全的分類，不洩漏金鑰或原始訊息",async()=>{
 const body={error:{message:"secret",details:[{reason:"API_KEY_INVALID"}]}};
 assert.equal(googleErrorStatus(400,body),"invalid_key");
 assert.equal(googleErrorStatus(429,{}),"quota_exceeded");
 assert.equal(googleErrorStatus(403,{error:{details:[{reason:"SERVICE_DISABLED"}]}}),"api_disabled");
 const search=createGooglePlaces({key:"secret",request:async()=>({ok:false,status:403,json:async()=>body})});
 assert.deepEqual(await search(24.95,121.24,"冰淇淋"),{status:"invalid_key",items:[]});
});
test("Google 搜尋需金鑰且只傳送指定欄位與位置",async()=>{
 assert.equal((await createGooglePlaces({key:""})(24.95,121.24,"雞蛋糕")).status,"not_configured");
 let calls=0;const search=createGooglePlaces({key:"test",request:async(url,options)=>{
  calls++;assert.match(url,/places:searchText$/);assert.equal(options.headers["X-Goog-Api-Key"],"test");
  assert.equal(JSON.parse(options.body).textQuery,"雞蛋糕");
  return {ok:true,json:async()=>({places:[place("小莫雞蛋糕",24.95,121.24)]})};
 }});
 assert.equal((await search(24.95,121.24,"雞蛋糕")).items[0].name,"小莫雞蛋糕");
 assert.equal((await search(0,0,"雞蛋糕")).status,"invalid");assert.equal(calls,1);
});
