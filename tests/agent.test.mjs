import test from "node:test";
import assert from "node:assert/strict";
import {intentOf,rankNearby,makeRequest,learnFeedback} from "../agent-logic.mjs";
test("recognizes compound drinks and budget",()=>{
 assert.deepEqual(intentOf("想喝波霸紅茶拿鐵，預算 180 元"),{category:"飲料",brand:"",budget:180,query:"波霸紅茶拿鐵"});
});

test("保留具體餐點名稱與修飾語",()=>{
 assert.equal(intentOf("我想吃附近的草莓蛋糕，預算 150 元").query,"草莓蛋糕");
 assert.equal(intentOf("想吃一碗牛肉麵").query,"牛肉麵");
 assert.equal(intentOf("想吃甜點").query,undefined);
 assert.equal(intentOf("想吃麥當勞薯條").query,"薯條");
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

import {withDeadline} from "../agent-logic.mjs";
test("location deadline rejects when permission never resolves",async()=>{
 await assert.rejects(withDeadline(()=>new Promise(()=>{}),10),/逾時/);
});
test("deadline accepts a response and propagates failures",async()=>{
 assert.equal(await withDeadline(()=>42,100),42);
 await assert.rejects(withDeadline(()=>Promise.reject(Error("denied")),100),/denied/);
});

import {locationErrorMessage} from "../agent-logic.mjs";
test("location failures explain permission, device and timeout separately",()=>{
 assert.match(locationErrorMessage(1),/權限/);
 assert.match(locationErrorMessage(2),/Windows/);
 assert.match(locationErrorMessage(3),/逾時/);
 assert.match(locationErrorMessage(undefined),/重試/);
});

import {distanceMeters,mealWindow,inQuietTime,parseCalendar,reminderDecision} from "../agent-logic.mjs";
test("home distance and overnight quiet hours",()=>{
 assert.equal(distanceMeters({lat:25,lon:121},{lat:25,lon:121}),0);
 assert.ok(distanceMeters({lat:25,lon:121},{lat:25.01,lon:121})>1000);
 assert.equal(inQuietTime("23:00","22:00","08:00"),true);
 assert.equal(inQuietTime("12:00","22:00","08:00"),false);
});
test("meal acknowledgement applies to one meal only",()=>{
 const now=new Date(2026,11,21,12,0),times=["08:00","12:00","18:00","22:00"];
 const meal=mealWindow(now,times);
 const args={now,times,active:true,quietStart:"22:00",quietEnd:"08:00",closed:{}};
 assert.equal(reminderDecision(args).type,"meal");
 assert.equal(reminderDecision({...args,closed:{[meal.key]:true}}),null);
 assert.equal(reminderDecision({...args,now:new Date(2026,11,21,18,0),closed:{[meal.key]:true}}).index,2);
});
test("calendar social event is acknowledged once",()=>{
 const events=parseCalendar("BEGIN:VEVENT\nUID:abc\nDTSTART:20261221T130000\nSUMMARY:與朋友去咖啡廳\nEND:VEVENT");
 assert.equal(events.length,1);
 const args={now:new Date(2026,11,21,12,30),times:[],active:true,quietStart:"22:00",quietEnd:"08:00",closed:{},events};
 assert.equal(reminderDecision(args).type,"social");
 assert.equal(reminderDecision({...args,seen:{[events[0].id]:true}}),null);
});

import {mealGreeting} from "../agent-logic.mjs";
test("evening greeting stays brief regardless of meal confirmation",()=>{
 const evening=new Date(2026,11,21,19,0);
 assert.equal(mealGreeting(evening),"寶寶晚上好。");
 assert.equal(mealGreeting(evening,true),"寶寶晚上好。");
 assert.equal(mealGreeting(evening,false,true),"寶寶晚上好。");
});


test("thirst and curry select the corresponding category",()=>{
 assert.equal(intentOf("我口渴了").category,"飲料");
 assert.equal(intentOf("想吃咖哩飯").category,"咖哩");
 const shops=[
  {name:"茶飲店",cuisines:["飲料"],isDeliveryAvailable:true,distanceKm:1,rating:4.5},
  {name:"咖哩屋",cuisines:["咖哩"],isDeliveryAvailable:true,distanceKm:1,rating:4.7}
 ];
 assert.equal(rankNearby(shops,intentOf("口渴"))[0].name,"茶飲店");
 assert.equal(rankNearby(shops,intentOf("想吃咖哩"))[0].name,"咖哩屋");
});
test("default ranking uses ratings, distance and preferences while excluding known restrictions",()=>{
 const shops=[
  {name:"牛肉店",cuisines:["牛肉"],isDeliveryAvailable:true,distanceKm:0.1,rating:5},
  {name:"日式店",cuisines:["日式"],isDeliveryAvailable:true,distanceKm:0.5,rating:4.6},
  {name:"麵店",cuisines:["麵"],isDeliveryAvailable:true,distanceKm:0.4,rating:4.5}
 ];
 const ranked=rankNearby(shops,intentOf("推薦"),200,[],{hard:["牛肉"],disliked:[],liked:["日式"]});
 assert.deepEqual(ranked.map(s=>s.name),["日式店","麵店"]);
});


import {validateSettings} from "../agent-logic.mjs";
test("settings reject invalid budgets and duplicate meal times",()=>{
 const times=["08:00","12:00","18:00","22:00"];
 assert.equal(validateSettings("200",times),"");
 assert.ok(validateSettings("",times));
 assert.ok(validateSettings("-1",times));
 assert.ok(validateSettings("2.5",times));
 assert.ok(validateSettings("200",["08:00","08:00","18:00","22:00"]));
 assert.ok(validateSettings("200",["25:00","12:00","18:00","22:00"]));
});

import {mealTimeOptions} from "../agent-logic.mjs";
test("time picker offers half-hour choices and preserves saved times",()=>{
 const options=mealTimeOptions("12:15");
 assert.equal(options.length,49);
 assert.ok(options.includes("12:15"));
 assert.ok(options.includes("08:00"));
 assert.equal(mealTimeOptions("12:00").length,48);
});

test("dessert requests rank dessert shops by distance and rating",()=>{
 const shops=[
  {name:"甜點屋",cuisines:["甜點"],isDeliveryAvailable:true,distanceKm:0.6,rating:4.8},
  {name:"蛋糕店",cuisines:["烘焙"],isDeliveryAvailable:true,distanceKm:1.2,rating:4.5},
  {name:"火鍋店",cuisines:["火鍋"],isDeliveryAvailable:true,distanceKm:0.1,rating:5}
 ];
 const intent=intentOf("想吃甜點");
 assert.equal(intent.category,"甜點");
 assert.deepEqual(rankNearby(shops,intent).map(s=>s.name),["甜點屋","蛋糕店"]);
});
test("unlisted food requests search the actual shop names and cuisines",()=>{
 const intent=intentOf("想吃鹽酥雞");
 assert.equal(intent.query,"鹽酥雞");
 const shops=[{name:"鹽酥雞攤",cuisines:[],isDeliveryAvailable:true},{name:"披薩店",cuisines:[],isDeliveryAvailable:true}];
 assert.deepEqual(rankNearby(shops,intent).map(s=>s.name),["鹽酥雞攤"]);
 assert.equal(intentOf("想吃什麼").query,undefined);
});

import {foodChoiceOptions} from "../agent-logic.mjs";
test("selectable suggestions respect explicit brand and category",()=>{
 assert.equal(foodChoiceOptions({brand:"麥當勞"})[0].query,"麥當勞 小薯");
 assert.deepEqual(foodChoiceOptions({category:"甜點"}).map(x=>x.label),["蛋糕","布丁","泡芙","冰淇淋"]);
 assert.deepEqual(foodChoiceOptions({brand:"未知品牌"}),[]);
});

import {simulationMenuOptions} from "../agent-logic.mjs";
test("simulated order picker uses shop context and preserves selected item",()=>{
 assert.deepEqual(simulationMenuOptions("貓芭芭甘草芭樂"),["甘草芭樂","切片芭樂","綜合水果"]);
 assert.equal(simulationMenuOptions("麥當勞","小薯").filter(x=>x==="小薯").length,1);
});

import {formatDeliveryAddress} from "../agent-logic.mjs";
test("delivery address includes optional floor without duplication",()=>{
 assert.equal(formatDeliveryAddress("中原路 10 號","3樓"),"中原路 10 號 3樓");
 assert.equal(formatDeliveryAddress("中原路 10 號 3樓","3樓"),"中原路 10 號 3樓");
 assert.equal(formatDeliveryAddress("中原路 10 號"),"中原路 10 號");
});

test("一般品項提供多種料理與飲料搜尋選項",()=>{
 const options=foodChoiceOptions();
 assert.ok(options.length>=40);
 assert.equal(new Set(options.map(x=>x.label)).size,options.length);
 for(const name of ["水餃","豆花","珍珠奶茶","咖哩飯","小薯"])
  assert.ok(options.some(x=>x.label===name&&x.query===name));
});

test("開場提供要與不要兩個選項",async()=>{
 const {greetingChoices}=await import("../agent-logic.mjs");
 assert.deepEqual(greetingChoices(),[
  {label:"要",action:"recommend"},{label:"不要",action:"decline"}
 ]);
});

test("無菜單時提供明確的搜尋參考",async()=>{
 const {menuSearchSuggestions}=await import("../agent-logic.mjs");
 assert.ok(menuSearchSuggestions("純i串燒販賣所").includes("雞肉串"));
 assert.ok(menuSearchSuggestions("飲料店").includes("紅茶"));
});
test("店家推薦只顯示同通路可售且有價格的前三項",async()=>{
 const {verifiedShopChoices}=await import("../agent-logic.mjs");
 const shop={code:"a",channel:"foodpanda"};
 const item=(name,price,extra={})=>({name,price,shopCode:"a",channel:"foodpanda",available:true,...extra});
 const result=verifiedShopChoices([item("甲",90),item("乙",70),item("丙",80),item("丁",100),
  item("停售",10,{available:false}),item("別店",1,{shopCode:"b"}),item("別平台",2,{channel:"Uber Eats"}),item("未知價",null)],shop);
 assert.deepEqual(result.items.map(x=>x.name),["乙","丙","甲"]);
 assert.equal(result.basis,"品項價格由低至高");
 assert.equal(verifiedShopChoices([],shop).items.length,0);
});
test("店家公開連結保留平台頁面或回到平台入口",async()=>{
 const {platformShopLink}=await import("../agent-logic.mjs");
 assert.equal(platformShopLink({channel:"foodpanda",url:"https://www.foodpanda.com.tw/restaurant/test"}),
  "https://www.foodpanda.com.tw/restaurant/test");
 assert.equal(platformShopLink({channel:"foodpanda",url:"https://example.com/"}),"https://www.foodpanda.com.tw/");
});
