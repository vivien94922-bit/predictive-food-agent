import test from "node:test";
import assert from "node:assert/strict";
import {selectMenuItems,searchMenus} from "../menu-service.mjs";
const item={name:"小薯",shop:"麥當勞",shopCode:"m",channel:"foodpanda",price:50,available:true,distanceKm:1,tags:["薯條"],orderCount:10,period:"2026-12",metricSource:"平台統計"};
test("keyword results match item and shop, exclude restrictions and sort by distance",()=>{
 const items=[item,{...item,name:"大薯",distanceKm:0.5},{...item,name:"蛋糕",shop:"甜點店",tags:[]}];
 assert.deepEqual(selectMenuItems(items,{query:"麥當勞 小薯"}).map(x=>x.name),["小薯"]);
 assert.equal(selectMenuItems(items,{query:"薯",hard:["小薯"]})[0].name,"大薯");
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
