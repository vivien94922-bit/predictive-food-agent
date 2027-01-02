import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createSyncStore} from "../src/sync-store.mjs";
import {createSyncClient} from "../src/sync-client.mjs";
import {cleanChatHistory} from "../src/chat-history.mjs";
import {createOsmPlaces,parseOsmPlaces} from "../src/osm-places.mjs";

test("同步資料以版本控制並排除地址及訂單憑證",async()=>{
 const directory=await mkdtemp(join(tmpdir(),"food-sync-"));
 try{
  const store=createSyncStore({directory,databaseUrl:""}),code="a".repeat(64);
  const input={prefs:{budget:180,home:{lat:1},records:[{shop:"店",item:"飯",address:"私人地址",orderId:"secret",feedback:{rating:5,detail:"好吃"}}]},chat:[{text:"你好",mine:true}]};
  assert.equal(await store.write(code,0,input),1);
  assert.equal(await store.write(code,0,input),null);
  const saved=await store.read(code);assert.equal(saved.data.prefs.budget,180);
  assert.equal(saved.data.prefs.home,undefined);assert.equal(saved.data.prefs.records[0].address,undefined);
  assert.equal(saved.data.prefs.records[0].orderId,undefined);
  assert.equal(await store.write(code,1,input),2);
  const reopened=createSyncStore({directory,databaseUrl:""});assert.equal((await reopened.read(code)).revision,2);
 }finally{await rm(directory,{recursive:true,force:true});}
});

test("不同瀏覽器連結、同步、衝突與本機備份",async()=>{
 const directory=await mkdtemp(join(tmpdir(),"food-client-"));
 const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
 try{
  const store=createSyncStore({directory,databaseUrl:""});
  const request=async(_,options)=>{
   const d=JSON.parse(options.body);let result;
   if(d.action==="pull")result=await store.read(d.code);
   else{const revision=await store.write(d.code,d.revision,d.data);result=revision?{revision}:null;}
   return {ok:Boolean(result),json:async()=>result?{...result,persistence:"local"}:{status:"conflict"}};
  };
  const a=storage(),b=storage(),code="b".repeat(64);
  a.setItem("p",JSON.stringify({budget:150,setupComplete:true}));a.setItem("p-chat",JSON.stringify([{text:"想吃排骨飯",mine:true}]));
  const first=createSyncClient({storage:a,key:"p",request,makeCode:()=>code});
  const second=createSyncClient({storage:b,key:"p",request});
  await first.create();await second.connect(code);
  assert.equal(JSON.parse(b.getItem("p")).budget,150);assert.match(b.getItem("p-chat"),/排骨飯/);
  assert.ok(b.getItem("p-sync-backup"));
  a.setItem("p",JSON.stringify({budget:200}));first.markDirty();await first.push();
  b.setItem("p",JSON.stringify({budget:100}));second.markDirty();await second.push();
  assert.equal(second.status,"conflict");assert.equal((await store.read(code)).data.prefs.budget,200);
  first.disconnect();second.disconnect();
 }finally{await rm(directory,{recursive:true,force:true});}
});

test("聊天紀錄限制長度並略過損毀項目",()=>{
 assert.equal(cleanChatHistory(Array.from({length:220},()=>({text:"a",mine:true}))).length,200);
 assert.deepEqual(cleanChatHistory([null,{text:3},{text:"ok",mine:false}]),[{text:"ok",mine:false}]);
});

test("免費地圖搜尋僅保留附近符合需求的餐飲店並快取",async()=>{
 const row=(name,lat,lon,type="restaurant")=>({name,lat:String(lat),lon:String(lon),type,category:"amenity",osm_type:"node",osm_id:1,display_name:name});
 const rows=[row("正忠排骨飯",24.958,121.218),row("灶腳排骨",24.952,121.24),row("排骨酥麵",24.95,121.24),row("排骨店",25.5,121.24),row("排骨路",24.95,121.24,"road")];
 assert.deepEqual(parseOsmPlaces(rows,24.95,121.24,"排骨飯").map(p=>p.name),["正忠排骨飯","灶腳排骨"]);
 let calls=0;const search=createOsmPlaces({request:async url=>{calls++;assert.equal(url.searchParams.get("q"),"排骨");return {ok:true,json:async()=>rows};}});
 assert.equal((await search(24.95,121.24,"排骨飯")).status,"ok");await search(24.95,121.24,"排骨飯");assert.equal(calls,1);
 assert.equal((await search(0,0,"排骨飯")).status,"invalid");
});
