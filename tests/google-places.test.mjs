import test from "node:test";
import assert from "node:assert/strict";
import {createGooglePlaces,normalizeGooglePlaces} from "../src/google-places.mjs";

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
