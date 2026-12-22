import {searchMenus} from "./menu-service.mjs";
import {runAgent} from "./src/agent.mjs";
import {lookupPublicMenu} from "./src/public-menu.mjs";
import {formatManualAddress,normalizeAddressResults} from "./src/address.mjs";
import {interpretGemini,geminiContent,chatGemini,estimateGemini,checkGemini} from "./src/gemini.mjs";
import {createOrderService} from "./order-service.mjs";
import {collectProviders} from "./providers.mjs";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {fetchNearbyShops} from "./foodpanda.mts";
import {parseRequest} from "./request.mjs";

export function validCoordinates(lat, lon) {
  return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
}
export async function interpret(text, key=process.env.OPENAI_API_KEY) {
  const fallback=parseRequest(text);
  if(process.env.GEMINI_API_KEY){
    try{return await interpretGemini(text);}catch{return {...fallback,model:"local"};}
  }
  if(!key)return {...fallback,model:"local"};
  try {
    const res=await fetch("https://api.openai.com/v1/chat/completions",{
      method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
      body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-4o-mini",response_format:{type:"json_object"},messages:[
        {role:"system",content:"理解繁體中文飲食對話與口語。很渴、口渴、嘴巴好乾表示想找飲料；肚子餓表示一般正餐。擷取明確餐點或品牌，優先保留指定品項。回傳 JSON {query:string,budget:number|null}。一般正餐用空 query。非飲食問題用空 query。不可編造店家價格。"},
        {role:"user",content:text}]}),signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw Error();
    const obj=JSON.parse((await res.json()).choices[0].message.content);
    if(typeof obj.query!=="string"||!(obj.budget==null||Number.isFinite(obj.budget)&&obj.budget>0))throw Error();
    return {query:obj.query.slice(0,80),budget:obj.budget,model:"remote"};
  }catch{return {...fallback,model:"local"};}
}
const files=new Map([["/","index.html"],["/styles.css","styles.css"],["/chat.js","chat.js"],["/request.mjs","request.mjs"],["/agent.mjs","agent.mjs"],["/agent-logic.mjs","agent-logic.mjs"]]);
files.set("/src/handoff.mjs","src/handoff.mjs");
export function createApp({nearby=fetchNearbyShops,interpretRequest=interpret}={}) {
  const orders=createOrderService();
  let aiCheck=null,aiCheckedAt=0;
  return createServer(async(req,res)=>{
    const send=(status,data)=>{res.writeHead(status,{"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify(data));};
    try{
      const url=new URL(req.url,"http://localhost");
      if(req.method==="GET"&&url.pathname==="/api/ai/status"){
        if(!aiCheck||Date.now()-aiCheckedAt>30000){
          aiCheckedAt=Date.now();aiCheck=checkGemini();
        }
        return send(200,await aiCheck);
      }
      if(req.method==="POST"&&url.pathname==="/api/estimate"){
        try{
          let body="";for await(const chunk of req){body+=chunk;if(body.length>1000)return send(413,{estimate:null});}
          const {shop,item}=JSON.parse(body);
          if(typeof shop!=="string"||typeof item!=="string"||!item.trim()||shop.length>100||item.length>100)
            return send(400,{estimate:null});
          if(!process.env.GEMINI_API_KEY)return send(200,{estimate:null});
          return send(200,{estimate:await estimateGemini(shop,item)});
        }catch{return send(200,{estimate:null});}
      }
      if(req.method==="POST"&&url.pathname==="/api/chat"){
        try{
          let body="";for await(const chunk of req){body+=chunk;if(body.length>8000)return send(413,{status:"invalid"});}
          const {text,history}=JSON.parse(body);
          if(typeof text!=="string"||!text.trim()||text.length>1000)return send(400,{status:"invalid"});
          if(!process.env.GEMINI_API_KEY)return send(200,{status:"not_configured"});
          const recent=Array.isArray(history)?history.slice(-6).filter(x=>x&&typeof x.text==="string")
           .map(x=>({role:x.role==="assistant"?"assistant":"user",text:x.text.slice(0,500)})):[];
          return send(200,{status:"gemini",...await chatGemini(text,recent)});
        }catch{return send(200,{status:"unavailable"});}
      }
      if(req.method==="POST"&&url.pathname==="/api/order/companion"){
        try{
          let body="";for await(const chunk of req){body+=chunk;if(body.length>500)return send(413,{reply:null});}
          const {stage}=JSON.parse(body);
          if(!["updated","confirm","tracking","delivered","feedback"].includes(stage))return send(400,{reply:null});
          if(!process.env.GEMINI_API_KEY)return send(200,{reply:null});
          const result=await geminiContent("你是親切的飯糰助理。情境代碼 "+stage+
           "。請回傳 JSON {\"reply\":\"簡短貼心問候\"}。只提供關懷語句，不宣稱訂單狀態，不加入價格或事實。");
          const reply=JSON.parse(result.text).reply;
          return send(200,{reply:typeof reply==="string"?reply.slice(0,80):null});
        }catch{return send(200,{reply:null});}
      }
      if(req.method==="POST"&&url.pathname==="/api/address/search"){
        try{
          let body="";for await(const chunk of req){body+=chunk;if(body.length>1000)return send(413,{error:"地址過長"});}
          const {base}=formatManualAddress(JSON.parse(body));
          const query=new URLSearchParams({q:base+", 台灣",format:"jsonv2",limit:"5",countrycodes:"tw","accept-language":"zh-TW"});
          const response=await fetch("https://nominatim.openstreetmap.org/search?"+query,{
            headers:{"User-Agent":"PredictiveFoodAgent/1.0"},signal:AbortSignal.timeout(12000)});
          if(!response.ok)throw Error();
          return send(200,{results:normalizeAddressResults(await response.json())});
        }catch{return send(503,{error:"地址查詢失敗，請確認欄位或稍後重試。"});}
      }
      if(req.method==="POST"&&url.pathname==="/api/public-menu"){
        try{
          let body="";for await(const chunk of req){body+=chunk;if(body.length>1000)return send(413,{error:"內容過長"});}
          const {shop}=JSON.parse(body);
          if(typeof shop!=="string"||!shop.trim()||shop.length>100)return send(400,{error:"店家名稱格式錯誤"});
          return send(200,await lookupPublicMenu(shop));
        }catch(e){return send(503,{error:e.message});}
      }
      if(req.method==="POST"&&url.pathname==="/api/agent/plan"){
        try{
          let body="";for await(const chunk of req){body+=chunk;if(body.length>10000)return send(413,{error:"內容過長"});}
          const d=JSON.parse(body);
          if(!validCoordinates(d.lat,d.lon)||typeof d.text!=="string"||!d.text.trim()||d.text.length>1000)
            return send(400,{error:"需求格式錯誤"});
          let sourceStatus="unavailable";
          const result=await runAgent({text:d.text,previous:{budget:Number.isFinite(d.budget)&&d.budget>0?d.budget:200,
            hard:Array.isArray(d.hard)?d.hard.filter(x=>typeof x==="string").slice(0,50):[]},
            search:async intent=>{
              const query=[intent.brand,intent.query||intent.category].filter(Boolean).join(" ");
              const data=await searchMenus({lat:d.lat,lon:d.lon,query,popular:false,budget:intent.budget,hard:intent.hard,disliked:[]});
              sourceStatus=data.status;return data.items;
            }});
          return send(200,{...result,sourceStatus});
        }catch(e){return send(503,{error:e.message});}
      }
      if(req.method==="GET"&&url.pathname.startsWith("/api/quotes/")){try{return send(200,orders.getQuote(decodeURIComponent(url.pathname.slice(12))));}catch(e){return send(400,{error:e.message});}}
      if(req.method==="GET"&&url.pathname==="/api/orders/capabilities")return send(200,orders.capabilities());
      if(req.method==="GET"&&url.pathname.startsWith("/api/orders/")){
        try{return send(200,await orders.status(decodeURIComponent(url.pathname.slice(12))));}
        catch(e){return send(400,{error:e.message});}
      }
      if(req.method==="POST"&&url.pathname==="/api/menu/search"){
        try{
          let body="";for await(const chunk of req){body+=chunk;if(body.length>10000)return send(413,{error:"內容過長"});}
          const d=JSON.parse(body);
          if(!validCoordinates(d.lat,d.lon)||!Number.isFinite(d.budget)||d.budget<=0||
             typeof d.query!=="string"||d.query.length>100)return send(400,{error:"搜尋條件格式錯誤"});
          const list=x=>Array.isArray(x)?x.filter(v=>typeof v==="string").slice(0,50):[];
          return send(200,await searchMenus({...d,hard:list(d.hard),disliked:list(d.disliked)}));
        }catch(e){return send(503,{error:e.message});}
      }
      if(req.method==="POST"&&["/api/quotes","/api/orders"].includes(url.pathname)){
        try{
          let body="";for await(const chunk of req){body+=chunk;if(body.length>10000)return send(413,{error:"內容過長"});}
          const data=JSON.parse(body);
          const result=url.pathname==="/api/quotes"?await orders.quote(data):await orders.submit(data.quoteId,data.confirmed===true);
          return send(200,result);
        }catch(e){return send(400,{error:e.message});}
      }
      if(req.method==="GET"&&url.pathname==="/api/shops"){
        const lat=Number(url.searchParams.get("lat")),lon=Number(url.searchParams.get("lon"));
        if(!url.searchParams.has("lat")||!url.searchParams.has("lon")||!validCoordinates(lat,lon))return send(400,{error:"位置格式錯誤"});
        return send(200,await collectProviders(lat,lon,{foodpanda:nearby}));
      }
      if(req.method==="POST"&&url.pathname==="/api/interpret"){
        let body="";for await(const chunk of req){body+=chunk;if(body.length>4000)return send(413,{error:"內容過長"});}
        const data=JSON.parse(body);
        if(typeof data.text!=="string"||!data.text.trim()||data.text.length>1000)return send(400,{error:"需求格式錯誤"});
        return send(200,await interpretRequest(data.text,data.local?"":undefined));
      }
      if(req.method==="GET"&&files.has(url.pathname)){
        const file=files.get(url.pathname);
        const mime=file.endsWith(".html")?"text/html":file.endsWith(".css")?"text/css":"text/javascript";
        res.writeHead(200,{"Content-Type":mime+"; charset=utf-8"});return res.end(await readFile(new URL(file,import.meta.url)));
      }
      send(404,{error:"找不到頁面"});
    }catch{send(503,{error:"服務暫時無法使用"});}
  });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  createApp().listen(Number(process.env.PORT||3000),"127.0.0.1",()=>console.log("食刻 http://127.0.0.1:"+(process.env.PORT||3000)));
}






