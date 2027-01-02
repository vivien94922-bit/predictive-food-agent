import test from "node:test";
import assert from "node:assert/strict";
import {selectMenuItems,searchMenus,normalizeMenuItems,getShopMenu,compareMenuItemsAcrossPlatforms,buildTestMenuItems} from "../menu-service.mjs";
const item={name:"小薯",shop:"麥當勞",shopCode:"m",channel:"foodpanda",price:50,available:true,distanceKm:1,tags:["薯條"],orderCount:10,period:"2026-12",metricSource:"平台統計"};
test("keyword results match item and shop, exclude restrictions and sort by distance",()=>{
 const items=[item,{...item,name:"大薯",distanceKm:0.5},{...item,name:"蛋糕",shop:"甜點店",tags:[]}];
 assert.deepEqual(selectMenuItems(items,{query:"麥當勞 小薯"}).map(x=>x.name),["小薯"]);
 assert.equal(selectMenuItems(items,{query:"薯",hard:["小薯"]})[0].name,"大薯");
});

test("餐點查詢比對菜單內容而非店名",()=>{
 const rows=[{...item,name:"原味雞蛋糕",shop:"阿明小吃",tags:[]},
  {...item,name:"薯條",shop:"雞蛋糕專賣店",tags:[]}];
 assert.deepEqual(selectMenuItems(rows,{query:"雞蛋糕",itemQuery:"雞蛋糕"}).map(x=>x.shop),["阿明小吃"]);
});
test("popular ranking requires comparable sourced metrics",()=>{
 const items=[1,2,3,4].map(n=>({...item,name:"薯"+n,orderCount:n}));
 items.push({...item,name:"未知",orderCount:null});
 assert.deepEqual(selectMenuItems(items,{popular:true}).map(x=>x.name),["薯4","薯3","薯2"]);
 assert.deepEqual(selectMenuItems([{...item,metricSource:null}],{popular:true}),[]);
});
test("missing menu integration is explicit",async()=>{
 assert.deepEqual(await searchMenus({lat:25,lon:121,query:"",popular:true,budget:200},{ }),{status:"not_configured",items:[]});
});
test("normalizeMenuItems unifies fields and labels data source",()=>{
 const {status,items,invalidCount}=normalizeMenuItems([
  {...item,description:" 現炸薯條 ",ingredients:["馬鈴薯",1],allergens:["麩質"],dataSource:"real",fetchedAt:"2026-12-30T00:00:00Z"},
  {...item,name:"測試餐",dataSource:"test"},
  {...item,name:"未標示餐"}]);
 assert.equal(status,"ok");assert.equal(invalidCount,0);
 assert.equal(items[0].description,"現炸薯條");
 assert.deepEqual(items[0].ingredients,["馬鈴薯"]);
 assert.equal(items[0].isRealtime,true);
 assert.equal(items[1].dataSourceLabel,"測試資料");
 assert.equal(items[1].isRealtime,false);
 assert.equal(items[2].dataSource,"unknown");
 assert.equal(items[2].isRealtime,false);
});
test("missing or invalid prices are excluded, counted and explained",()=>{
 const result=normalizeMenuItems([item,{...item,name:"無價"},{...item,name:"負價",price:-1},{...item,name:"字串價",price:"50"}]
  .map((x,i)=>i===1?{...x,price:undefined}:x));
 assert.equal(result.items.length,1);
 assert.equal(result.invalidCount,3);
 assert.deepEqual(result.invalid.map(x=>x.reason),["missing_price","invalid_price","invalid_price"]);
});
test("empty and all-invalid menus report explicit status",()=>{
 assert.equal(normalizeMenuItems([]).status,"empty");
 assert.equal(normalizeMenuItems([{name:"x"}]).status,"no_valid_items");
 assert.equal(normalizeMenuItems(null).status,"invalid_input");
});
test("popularity without period and source is cleared, not claimed",()=>{
 const {items}=normalizeMenuItems([{...item,period:null,metricSource:null}]);
 assert.equal(items[0].orderCount,null);
});
test("getShopMenu returns one shop menu with explicit statuses",()=>{
 const items=[item,{...item,name:"大薯",price:65},{...item,name:"蛋糕",shop:"甜點店",shopCode:"s"}];
 const menu=getShopMenu(items,{channel:"foodpanda",shopCode:"m"});
 assert.equal(menu.status,"ok");
 assert.deepEqual(menu.items.map(x=>x.name),["小薯","大薯"]);
 assert.equal(getShopMenu(items,{channel:"foodpanda",shopCode:"nope"}).status,"not_found");
 assert.equal(getShopMenu([],{shopCode:"m"}).status,"empty");
 const broken=getShopMenu([{...item,price:null}],{shopCode:"m"});
 assert.equal(broken.status,"empty");assert.equal(broken.invalidCount,1);
});
test("hard restrictions and dislikes filter by ingredient, allergen, tag and description",()=>{
 const items=[{...item,name:"花生薯",ingredients:["Peanut"]},
  {...item,name:"起司薯",allergens:["牛奶"]},
  {...item,name:"勁辣薯",description:"特製辣味胡椒"},
  {...item,name:"海苔薯",tags:["海苔"]},item];
 const picked=selectMenuItems(items,{hard:["peanut","辣"],disliked:["牛奶","海苔"]});
 assert.deepEqual(picked.map(x=>x.name),["小薯"]);
});
test("liked preferences prioritize matching items within budget",()=>{
 const items=[
  {...item,name:"原味餐",distanceKm:0.3,price:80,tags:["飯"]},
  {...item,name:"清淡雞胸餐",distanceKm:1.5,price:130,tags:["低脂","高蛋白"],description:"少油少鹽"},
  {...item,name:"昂貴雞胸餐",distanceKm:0.2,price:300,tags:["低脂","高蛋白"]}
 ];
 const picked=selectMenuItems(items,{budget:200,liked:["低脂","少油"]});
 assert.deepEqual(picked.map(x=>x.name),["清淡雞胸餐","原味餐"]);
});
test("compareMenuItemsAcrossPlatforms compares the same dish",()=>{
 const items=[{...item,shop:"麥當勞分店",dataSource:"real"},{...item,shop:"麥當勞",channel:"Uber Eats",shopCode:"u",price:60,dataSource:"real"}];
 const [cmp]=compareMenuItemsAcrossPlatforms(items);
 assert.equal(cmp.comparable,true);
 assert.equal(cmp.cheapestChannel,"foodpanda");
 assert.equal(cmp.priceDifference,10);
 assert.equal(cmp.offers.length,2);
});
test("tied dish prices do not claim a cheapest channel",()=>{
 const items=[{...item,price:50,dataSource:"real"},{...item,channel:"Uber Eats",shopCode:"u",price:50,dataSource:"real"}];
 const [cmp]=compareMenuItemsAcrossPlatforms(items);
 assert.equal(cmp.comparable,true);
 assert.equal(cmp.cheapestChannel,null);
 assert.equal(cmp.priceDifference,0);
});
test("test or unlabelled prices are not compared against real prices",()=>{
 const items=[{...item,dataSource:"real"},{...item,channel:"Uber Eats",shopCode:"u",price:60,dataSource:"test"}];
 const [cmp]=compareMenuItemsAcrossPlatforms(items);
 assert.equal(cmp.comparable,false);
 assert.equal(cmp.cheapestChannel,null);
 assert.equal(cmp.priceDifference,null);
 const unlabelled=compareMenuItemsAcrossPlatforms([item,{...item,channel:"Uber Eats",shopCode:"u"}]);
 assert.equal(unlabelled[0].comparable,false);
});
test("different dishes or single platform are not forced to compare",()=>{
 assert.deepEqual(compareMenuItemsAcrossPlatforms([item,{...item,name:"大薯",channel:"Uber Eats"}]),[]);
 assert.deepEqual(compareMenuItemsAcrossPlatforms([item]),[]);
});
test("searchMenus handles gateway errors, empty menus, filtering and comparisons",async()=>{
 const cfg={MENU_GATEWAY_URL:"https://example.com/menus"};
 await assert.rejects(()=>searchMenus({lat:25,lon:121},{MENU_GATEWAY_URL:"http://example.com/menus"}),/HTTPS/);
 await assert.rejects(()=>searchMenus({lat:25,lon:121},cfg,async()=>({ok:false,status:503})),/暫時無法使用/);
 await assert.rejects(()=>searchMenus({lat:25,lon:121},cfg,async()=>{throw Error("network down");}),/network down/);
 await assert.rejects(()=>searchMenus({lat:25,lon:121},cfg,async()=>({ok:true,json:async()=>({items:null})})),/菜單格式錯誤/);
 const empty=await searchMenus({lat:25,lon:121},cfg,async()=>({ok:true,json:async()=>({items:[],fetchedAt:"2026-12-30T00:00:00Z"})}));
 assert.equal(empty.status,"connected");
 assert.equal(empty.menuStatus,"empty");
 assert.deepEqual(empty.items,[]);
 const noMatch=await searchMenus({lat:25,lon:121,budget:30},cfg,async()=>({ok:true,json:async()=>({items:[item]})}));
 assert.equal(noMatch.menuStatus,"no_match");
 assert.deepEqual(noMatch.items,[]);
 const connected=await searchMenus({lat:25,lon:121,budget:200,channel:"foodpanda",shopCode:"m"},cfg,async()=>({
  ok:true,json:async()=>({
   fetchedAt:"2026-12-30T00:00:00Z",
   items:[
    item,
    {...item,name:"缺價品項",price:null},
    {...item,channel:"Uber Eats",shopCode:"u",price:60},
    {...item,name:"測試品項",dataSource:"test"}
   ]
  })
 }));
 assert.equal(connected.status,"connected");
 assert.equal(connected.menuStatus,"ok");
 assert.equal(connected.invalidCount,1);
 assert.deepEqual(connected.items.map(x=>x.name),["小薯","測試品項"]);
 assert.equal(connected.items[0].isRealtime,true);
 assert.equal(connected.items[1].dataSource,"test");
 assert.equal(connected.comparisons.length,1);
 assert.equal(connected.comparisons[0].cheapestChannel,"foodpanda");
 assert.equal(connected.comparisons[0].priceDifference,10);
});
test("opt-in ENABLE_MENU_TEST_DATA returns labelled test menu for selected shop and filters restrictions",async()=>{
 const off=await searchMenus({lat:25,lon:121,query:"麥當勞 (S338 中壢環中東店)",channel:"foodpanda",shopCode:"k9aq",budget:200},{});
 assert.equal(off.status,"not_configured");
 const res=await searchMenus(
  {lat:25,lon:121,query:"麥當勞 (S338 中壢環中東店)",channel:"foodpanda",shopCode:"k9aq",budget:200,hard:["辣","牛奶"]},
  {ENABLE_MENU_TEST_DATA:"1"}
 );
 assert.equal(res.status,"connected");
 assert.equal(res.isTestData,true);
 assert.equal(res.dataSource,"test");
 assert.equal(res.dataSourceLabel,"測試資料");
 assert.ok(res.items.length>=2);
 assert.ok(res.items.every(i=>i.shopCode==="k9aq"&&i.channel==="foodpanda"&&i.dataSource==="test"&&i.dataSourceLabel==="測試資料"&&i.isRealtime===false&&i.orderCount===null));
 assert.ok(res.items.every(i=>!i.name.includes("辣")&&!i.allergens.includes("牛奶")));
 const general=await searchMenus({lat:25,lon:121,query:"小薯",budget:200},{ENABLE_MENU_TEST_DATA:"1"});
 assert.equal(general.status,"connected");
 assert.ok(general.comparisons.length>=1);
 assert.equal(general.comparisons[0].comparable,true);
 assert.ok(buildTestMenuItems({query:"未知獨立店",shopCode:"x1"}).every(i=>i.dataSource==="test"));
});
