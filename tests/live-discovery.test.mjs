import test from "node:test";
import assert from "node:assert/strict";
import {liveFoodSuggestions,describeWeather} from "../agent-logic.mjs";
import {deploymentAccess,listenHost} from "../src/deployment-access.mjs";
import {chatGemini} from "../src/gemini.mjs";

const shop={code:"a",name:"茶店",channel:"foodpanda",cuisines:["飲料"],
 distanceKm:1,isDeliveryAvailable:true,isTemporaryClosed:false};

test("recommendations use only open shops and matching available menu items",()=>{
 const items=[
  {shopCode:"a",channel:"foodpanda",name:"紅茶",price:30,available:true},
  {shopCode:"b",channel:"foodpanda",name:"不存在",price:20,available:true},
  {shopCode:"a",channel:"Uber Eats",name:"其他店",price:20,available:true},
  {shopCode:"a",channel:"foodpanda",name:"售完",price:20,available:false}
 ];
 assert.deepEqual(liveFoodSuggestions([shop,{...shop,code:"b",isTemporaryClosed:true}],items),
  [{label:"紅茶",shop:"茶店",price:30,kind:"menu"}]);
 assert.deepEqual(liveFoodSuggestions([shop],[]),[{label:"飲料",shop:"茶店",kind:"cuisine"}]);
 assert.deepEqual(liveFoodSuggestions([{...shop,isDeliveryAvailable:false}],items),[]);
});

test("weather distinguishes rain, snow and unavailable readings",()=>{
 assert.equal(describeWeather({temperature_2m:18,weather_code:51}),"下雨 18°C");
 assert.equal(describeWeather({temperature_2m:0,weather_code:71}),"降雪 0°C");
 assert.equal(describeWeather(null),"天氣暫時無法取得");
});

test("public deployment requires credentials and rejects cross-site writes",()=>{
 const req={method:"POST",headers:{host:"example.com",origin:"https://example.com",
  authorization:"Basic "+Buffer.from("demo:secret").toString("base64")}};
 assert.equal(deploymentAccess(req,"secret").allowed,true);
 assert.equal(deploymentAccess({...req,headers:{...req.headers,origin:"https://evil.example"}},"secret").status,403);
 assert.equal(deploymentAccess({...req,headers:{host:"example.com"}},"secret").status,401);
 assert.equal(deploymentAccess(req,undefined).allowed,true);
 assert.equal(listenHost({RENDER:"true"}),"0.0.0.0");
 assert.equal(listenHost({RENDER:"true",HOST:"127.0.0.1"}),"0.0.0.0");
 assert.equal(listenHost({}),"0.0.0.0");
 assert.equal(listenHost({HOST:"127.0.0.1"}),"127.0.0.1");
});

test("Gemini returns structured conversational food intent using history",async()=>{
 let prompt="";
 const result=await chatGemini("附近有什麼吃的",[{role:"user",text:"預算200"}],{
  key:"test",request:async(_url,opts)=>{
   prompt=JSON.parse(opts.body).contents[0].parts[0].text;
   return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({
    kind:"food",reply:"幫你找附近店家。",query:""
   })}]}}]})};
  }
 });
 assert.equal(result.kind,"food");
 assert.match(prompt,/預算200/);
 assert.match(prompt,/附近有什麼吃的/);
});
