import test from "node:test";
import assert from "node:assert/strict";
import {nutritionReferences,nutritionSource} from "../src/nutrition.mjs";
import {nearestCwaObservation,createCwaWeather} from "../src/cwa-weather.mjs";
import {intentOf,rankNearby,mapsSearchUrl,shopMatchStrength} from "../agent-logic.mjs";

test("食藥署參考值保留樣本與每百克單位，不把整份餐點當成食材",()=>{
 const food=nutritionReferences("無糖豆漿")[0];
 assert.equal(food.name,"豆漿(無糖)");assert.equal(food.kcal,35);assert.equal(food.protein,3.6);
 assert.equal(nutritionReferences("排骨飯").length,0);
 assert.match(nutritionSource,/data\.gov\.tw/);
});
test("氣象站依位置與時效選擇，無效資料不冒充即時觀測",async()=>{
 const now=Date.now(),station=(lat,lon,age=0)=>({StationName:"測站",
  GeoInfo:{Coordinates:[{CoordinateName:"WGS84",StationLatitude:lat,StationLongitude:lon}]},
  ObsTime:{DateTime:new Date(now-age).toISOString()},WeatherElement:{AirTemperature:"23",Weather:"陰有雨"}});
 const data={success:"true",records:{Station:[station(25,121,20000000),station(24.95,121.24),station(25.1,121.5)]}};
 assert.equal(nearestCwaObservation(data,24.95,121.24,now).temperature,23);
 assert.equal(nearestCwaObservation({records:{Station:[station(25,121,20000000)]}},25,121,now),null);
 let calls=0;
 const weather=createCwaWeather({key:"test",clock:()=>now,request:async()=>{calls++;return {ok:true,json:async()=>data};}});
 assert.equal((await weather(24.95,121.24)).status,"ok");await weather(24.95,121.24);assert.equal(calls,1);
 assert.equal((await createCwaWeather({key:""})(25,121)).status,"not_configured");
});
test("排骨飯優先精確店名，排除甜點與麵店並標示便當候選",()=>{
 const shop=(name,cuisines,distanceKm)=>({name,cuisines,distanceKm,isDeliveryAvailable:true});
 const shops=[shop("Amber 可麗餅",["甜點"],0.05),shop("酸辣粉",["中式","麵食"],0.08),
  shop("正忠排骨飯",["飯盒供應商"],1),shop("恣翔便當",["便當"],0.2),shop("灶腳排骨",["台灣菜"],0.5)];
 const intent=intentOf("我想吃排骨飯");
 assert.equal(intent.query,"排骨飯");
 assert.deepEqual(rankNearby(shops,intent).map(s=>s.name),["正忠排骨飯","灶腳排骨"]);
 assert.deepEqual(rankNearby([shops[3]],intent).map(s=>s.name),["恣翔便當"]);
 assert.equal(intentOf("我想吃牛肉麵").query,"牛肉麵");
 assert.equal(shopMatchStrength(shops[0],intent.query),0);
 assert.equal(new URL(mapsSearchUrl(intent.query,"中壢區")).searchParams.get("query"),"排骨飯 中壢區");
});

test("雞蛋糕需求不可降級成一般甜點推薦",()=>{
 const shop=(name,cuisines,distanceKm)=>({name,cuisines,distanceKm,isDeliveryAvailable:true});
 const unrelated=[shop("貓芭芭甘草芭樂",["甜點","水果/果汁"],0.215),
  shop("熊豆花",["甜點","豆花"],0.336),shop("甜緣冰品豆花店",["甜點","豆花"],0.413)];
 const intent=intentOf("我想吃雞蛋糕，預算 150 元");
 assert.equal(intent.query,"雞蛋糕");assert.equal(intent.budget,150);
 assert.deepEqual(rankNearby(unrelated,intent),[]);
 assert.deepEqual(rankNearby([...unrelated,shop("爆漿雞蛋糕",["甜點"],1)],intent).map(s=>s.name),["爆漿雞蛋糕"]);
 assert.equal(intentOf("我想吃甜點").query,undefined);
 assert.equal(intentOf("我想吃豆花").query,"豆花");
});
