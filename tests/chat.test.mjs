import test from "node:test";
import assert from "node:assert/strict";
import {parseRequest,rankShops} from "../request.mjs";
import {validCoordinates,interpret,createApp} from "../server.mjs";

test("parses budget and food keyword",()=>{
  assert.deepEqual(parseRequest("想吃雞肉飯，預算 200 元"),{query:"雞肉飯",budget:200});
  assert.deepEqual(parseRequest("想吃午餐"),{query:"",budget:null});
});
test("ranks matching shops by distance without mutating input",()=>{
  const shops=[{name:"麵店",distanceKm:2},{name:"麵館",distanceKm:1},{name:"茶店",distanceKm:0.2}];
  assert.deepEqual(rankShops(shops,"麵").map(s=>s.name),["麵館","麵店"]);
  assert.equal(shops[0].name,"麵店");
});
test("coordinates and local interpretation",async()=>{
  assert.equal(validCoordinates(25,121),true);
  assert.equal(validCoordinates(91,121),false);
  assert.equal((await interpret("想吃麵","")).model,"local");
});
test("HTTP endpoints return real adapter results and reject missing coordinates",async()=>{
  const server=createApp({nearby:async()=>({shops:[{name:"測試店",cuisines:[],isDeliveryAvailable:true}]})});
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  try{
    const base="http://127.0.0.1:"+server.address().port;
    assert.equal((await fetch(base+"/")).status,200);
    assert.equal((await fetch(base+"/api/shops")).status,400);
    assert.equal((await (await fetch(base+"/api/shops?lat=25&lon=121")).json()).shops[0].name,"測試店");
  }finally{await new Promise(r=>server.close(r));}
});

