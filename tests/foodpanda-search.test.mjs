import test from "node:test";
import assert from "node:assert/strict";
import {fetchFoodpandaSearch} from "../foodpanda.mts";
import {foodpandaSearchUrl} from "../agent-logic.mjs";
import {createApp} from "../server.mjs";

test("platform search sends the exact food and location and excludes closed vendors",async()=>{
 const vendor={code:"a",name:"小莫",vertical_segment:"restaurants",is_active:true,
  redirection_url:"https://foodpanda.com.tw/restaurant/a/test",
  metadata:{is_delivery_available:true},cuisines:[{name:"甜點"}]};
 const result=await fetchFoodpandaSearch(24.957,121.241," 雞蛋糕 ",async(url,options)=>{
  assert.match(url,/search\/api\/v1\/feed$/);
  const body=JSON.parse(options.body);
  assert.equal(body.q,"雞蛋糕");
  assert.deepEqual(body.location.point,{longitude:121.241,latitude:24.957});
  return Response.json({feed:{items:[{items:[vendor,{...vendor,code:"closed",is_active:false}]}]}});
 });
 assert.deepEqual(result.shops.map(s=>s.name),["小莫"]);
 await assert.rejects(fetchFoodpandaSearch(24.957,121.241,"冰淇淋",async()=>new Response("",{status:404})));
});

test("Foodpanda link preserves the food and delivery location",()=>{
 const url=new URL(foodpandaSearchUrl("雞蛋糕",{lat:24.957,lon:121.241}));
 assert.equal(url.hostname,"www.foodpanda.com.tw");
 assert.equal(url.searchParams.get("query"),"雞蛋糕");
 assert.equal(url.searchParams.get("lat"),"24.957");
 assert.equal(url.searchParams.get("lng"),"121.241");
});

test("search route validates input and distinguishes unavailable from empty",async()=>{
 const calls=[];
 const server=createApp({foodpandaSearch:async(lat,lon,q)=>{
  calls.push([lat,lon,q]);if(q==="失敗")throw Error("unavailable");
  return {shops:[],fetchedAt:"now"};
 }});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 try{
  const base="http://127.0.0.1:"+server.address().port+"/api/shops/search?";
  assert.equal((await fetch(base+"lat=&lon=121&query=雞蛋糕")).status,400);
  const result=await (await fetch(base+"lat=24.957&lon=121.241&query=雞蛋糕")).json();
  assert.equal(result.status,"connected");
  assert.deepEqual(calls[0],[24.957,121.241,"雞蛋糕"]);
  assert.equal((await (await fetch(base+"lat=24.957&lon=121.241&query=失敗")).json()).status,"unavailable");
 }finally{await new Promise(r=>server.close(r));}
});
