import {demoContext,demoShops,searchDemoMenu,demoMenu} from "./src/demo-fixtures.mjs";
import {searchMenus} from "./menu-service.mjs";
import {runAgent} from "./src/agent.mjs";
import {lookupPublicMenu} from "./src/public-menu.mjs";
import {formatManualAddress,normalizeAddressResults} from "./src/address.mjs";
import {interpretGemini,geminiContent,chatGemini,estimateGemini,checkGemini} from "./src/gemini.mjs";
import {createOrderService} from "./order-service.mjs";
import {createMuseQuoteClient,isLocalQuoteRequest} from "./muse-quote-client.mjs";
import {collectProviders,normalizePartnerShops} from "./providers.mjs";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {fetchNearbyShops,fetchFoodpandaSearch} from "./foodpanda.mts";
import {parseRequest} from "./request.mjs";
import {deploymentAccess,listenHost} from "./src/deployment-access.mjs";
import {createCwaWeather} from "./src/cwa-weather.mjs";
import {createOsmPlaces} from "./src/osm-places.mjs";
import {createGooglePlaces} from "./src/google-places.mjs";
import {createSyncStore,validSyncCode} from "./src/sync-store.mjs";
const externalAiEnabled=()=>process.env.ENABLE_EXTERNAL_AI==="1";

export function validCoordinates(lat, lon) {
  return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
}
export async function interpret(text, key=process.env.OPENAI_API_KEY) {
  const fallback=parseRequest(text);
  if(!externalAiEnabled())return {...fallback,model:"local"};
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
files.set("/workspace.css","workspace.css");
files.set("/privacy.html","privacy.html");
files.set("/src/handoff.mjs","src/handoff.mjs");
files.set("/src/alarm.mjs","src/alarm.mjs");
files.set("/src/learning.mjs","src/learning.mjs");
files.set("/src/order-progress.mjs","src/order-progress.mjs");
files.set("/src/nutrition.mjs","src/nutrition.mjs");
files.set("/src/chat-history.mjs","src/chat-history.mjs");
files.set("/src/sync-data.mjs","src/sync-data.mjs");
files.set("/src/sync-client.mjs","src/sync-client.mjs");
files.set("/src/fda-nutrition.json","src/fda-nutrition.json");
files.set("/muse-quote-ui.mjs","muse-quote-ui.mjs");
files.set("/muse-chat.mjs","muse-chat.mjs");
export function createApp({demoMode=false,demoClock=Date.now,nearby=fetchNearbyShops,foodpandaSearch=fetchFoodpandaSearch,interpretRequest=interpret,menuSearch=searchMenus,orders=createOrderService(),museQuotes=createMuseQuoteClient(),museSearch=createMuseQuoteClient({kind:"search"}),museCart=createMuseQuoteClient({kind:"cart"})}={}) {
 const cwaWeather=createCwaWeather();
 const osmPlaces=createOsmPlaces();
 const googlePlaces=createGooglePlaces();
 let googleDay="",googleCount=0;
 const syncStore=createSyncStore(),syncLimits=new Map();
  if(demoMode){
    // Ignore all real integration credentials in offline demo.
    menuSearch=async data=>searchDemoMenu(data);
    orders=createOrderService({config:{ENABLE_ORDER_SIMULATION:"1"},clock:demoClock,request:async()=>{throw Error("示範模式禁止外部送單");}});
    museQuotes=museSearch=museCart={enabled:false,create:async()=>{throw Object.assign(Error("示範模式不使用 Muse"),{status:503});},get:async()=>{throw Object.assign(Error("示範模式不使用 Muse"),{status:503});}};
  }
  const stringList=x=>Array.isArray(x)?x.filter(v=>typeof v==="string").slice(0,50):[];
  let aiCheck=null,aiCheckedAt=0;
  return createServer(async(req,res)=>{
    const send=(status,data)=>{res.writeHead(status,{"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify(data));};
    try{
      const url=new URL(req.url,"http://localhost");
      if(req.method==="GET"&&url.pathname==="/healthz")return send(200,{status:"ok"});
      const access=deploymentAccess(req,process.env.APP_ACCESS_PASSWORD);
      if(!access.allowed){
        if(access.status===401)res.setHeader("WWW-Authenticate",'Basic realm="Food Assistant", charset="UTF-8"');
        return send(access.status,{error:"需要登入或請求來源不受允許"});
      }
      if(req.method==="GET"&&url.pathname==="/api/demo/info"){
        return send(200,demoMode?{enabled:true,...demoContext}:{enabled:false});
      }
      if(demoMode){
        if(req.method==="GET"&&url.pathname==="/api/health")return send(200,{status:"ok",version:"1.0.0",demo:true,services:{gemini:"not_configured",menu:"test_data",muse:{search:false,quote:false,cart:false},orders:orders.capabilities()}});
        if(req.method==="GET"&&url.pathname==="/api/ai/status")return send(200,{status:"not_configured",demo:true});
        if(req.method==="POST"&&url.pathname==="/api/chat"){req.resume();return send(200,{status:"not_configured",demo:true});}
        if(req.method==="POST"&&url.pathname==="/api/estimate"){req.resume();return send(200,{estimate:null});}
        if(req.method==="POST"&&url.pathname==="/api/order/companion"){req.resume();return send(200,{reply:null});}
        if(req.method==="POST"&&url.pathname==="/api/public-menu"){req.resume();return send(200,{status:"not_configured",items:[]});}
        if(req.method==="POST"&&url.pathname==="/api/address/search"){req.resume();return send(200,{results:[{label:demoContext.address,lat:demoContext.lat,lon:demoContext.lon}]});}
      }
      if(req.method==="GET"&&url.pathname==="/api/health"){
        return send(200,{status:"ok",version:"1.0.0",services:{gemini:!externalAiEnabled()?"disabled":process.env.GEMINI_API_KEY?"configured":"not_configured",menu:process.env.MENU_GATEWAY_URL?"configured":process.env.ENABLE_MENU_TEST_DATA==="1"?"test_data":"not_configured",muse:{search:museSearch.enabled,quote:museQuotes.enabled,cart:museCart.enabled},orders:orders.capabilities()}});
      }
      if(req.method==="GET"&&url.pathname==="/api/weather"){
        const lat=Number(url.searchParams.get("lat")),lon=Number(url.searchParams.get("lon"));
        if(!url.searchParams.has("lat")||!url.searchParams.has("lon")||!validCoordinates(lat,lon))
          return send(400,{status:"invalid"});
        return send(200,demoMode?{status:"not_configured"}:await cwaWeather(lat,lon));
      }
      if(req.method==="GET"&&url.pathname==="/api/places"){
        const lat=Number(url.searchParams.get("lat")),lon=Number(url.searchParams.get("lon"));
        if(!url.searchParams.has("lat")||!url.searchParams.has("lon"))return send(400,{status:"invalid",items:[]});
        return send(200,demoMode?{status:"not_configured",items:[]}:await osmPlaces(lat,lon,url.searchParams.get("query")));
      }
      if(req.method==="GET"&&url.pathname==="/api/google-places"){
        if(demoMode)return send(200,{status:"not_configured",items:[]});
        const lat=Number(url.searchParams.get("lat")),lon=Number(url.searchParams.get("lon")),query=url.searchParams.get("query");
        if(!url.searchParams.has("lat")||!url.searchParams.has("lon"))return send(400,{status:"invalid",items:[]});
        if(!process.env.GOOGLE_MAPS_DEMO_KEY)return send(200,{status:"not_configured",items:[]});
        const day=new Date().toISOString().slice(0,10);if(day!==googleDay){googleDay=day;googleCount=0;}
        if(googleCount>=80)return send(200,{status:"limit",items:[]});
        googleCount++;return send(200,await googlePlaces(lat,lon,query));
      }
      if(req.method==="POST"&&url.pathname==="/api/sync"){
        if(demoMode){req.resume();return send(403,{status:"disabled"});}
        const ip=req.socket.remoteAddress||"unknown",now=Date.now();
        let limit=syncLimits.get(ip);if(!limit||now-limit.start>60000){limit={start:now,count:0};syncLimits.set(ip,limit);}
        if(syncLimits.size>2000)for(const [key,v] of syncLimits)if(now-v.start>60000)syncLimits.delete(key);
        if(++limit.count>120){req.resume();return send(429,{status:"rate_limited"});}
        let body="";for await(const chunk of req){body+=chunk;if(body.length>350000)return send(413,{status:"too_large"});}
        let d;try{d=JSON.parse(body);}catch{return send(400,{status:"invalid"});}
        if(!validSyncCode(d.code)||!["pull","push"].includes(d.action))return send(400,{status:"invalid"});
        try{
          if(d.action==="pull"){
            const result=await syncStore.read(d.code);
            return result?send(200,{status:"ok",...result,persistence:syncStore.persistence}):send(404,{status:"not_found"});
          }
          if(!Number.isSafeInteger(d.revision)||d.revision<0||!d.data||typeof d.data!=="object")return send(400,{status:"invalid"});
          const revision=await syncStore.write(d.code,d.revision,d.data);
          return revision===null?send(409,{status:"conflict"}):send(200,{status:"ok",revision,persistence:syncStore.persistence});
        }catch{return send(503,{status:"unavailable"});}
      }
      // Muse 報價任務獨立於正式下單流程，只允許本機網站使用
      if(["/api/muse-quotes","/api/muse-search","/api/muse-cart-preview"].some(base=>url.pathname===base||url.pathname.startsWith(base+"/"))){
        const isSearch=url.pathname==="/api/muse-search"||url.pathname.startsWith("/api/muse-search/");
        const isCart=url.pathname==="/api/muse-cart-preview"||url.pathname.startsWith("/api/muse-cart-preview/");
        const base=isCart?"/api/muse-cart-preview":isSearch?"/api/muse-search":"/api/muse-quotes";
        const client=isCart?museCart:isSearch?museSearch:museQuotes;
        if(!isLocalQuoteRequest(req))return send(403,{error:"僅允許本機飯糰助理網站使用"});
        res.setHeader("Cache-Control","no-store");
        try{
          if(req.method==="GET"&&url.pathname===base+"/config")
            return send(200,{enabled:client.enabled});
          if(req.method==="POST"&&url.pathname===base){
            if((req.headers["content-type"]||"").split(";")[0].trim().toLowerCase()!=="application/json")
              return send(415,{error:"Content-Type 必須為 application/json"});
            const chunks=[];let size=0;
            for await(const chunk of req.iterator({destroyOnReturn:false})){
              size+=chunk.length;
              if(size>4096){req.resume();return send(413,{error:"內容過長"});}
              chunks.push(chunk);
            }
            let data;try{data=JSON.parse(Buffer.concat(chunks).toString("utf8"));}
            catch{return send(400,{error:"Invalid JSON"});}
            const result=await client.create(data);return send(result.status,result.data);
          }
          if(req.method==="GET"&&url.pathname.startsWith(base+"/")){
            const result=await client.get(url.pathname.slice(base.length+1));
            return send(result.status,result.data);
          }
          return send(404,{error:"找不到報價 API"});
        }catch(e){return send(e.status||503,{error:e.status?e.message:"報價服務暫時無法使用"});}
      }
      if(req.method==="GET"&&url.pathname==="/api/ai/status"){
        if(!externalAiEnabled())return send(200,{status:"disabled"});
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
          if(!externalAiEnabled()||!process.env.GEMINI_API_KEY)return send(200,{estimate:null});
          return send(200,{estimate:await estimateGemini(shop,item)});
        }catch{return send(200,{estimate:null});}
      }
      if(req.method==="POST"&&url.pathname==="/api/chat"){
        try{
          let body="";for await(const chunk of req){body+=chunk;if(body.length>8000)return send(413,{status:"invalid"});}
          const {text,history}=JSON.parse(body);
          if(typeof text!=="string"||!text.trim()||text.length>1000)return send(400,{status:"invalid"});
          if(!externalAiEnabled()||!process.env.GEMINI_API_KEY)return send(200,{status:"not_configured"});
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
          if(!externalAiEnabled()||!process.env.GEMINI_API_KEY)return send(200,{reply:null});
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
          const {shop,item=""}=JSON.parse(body);
          if(typeof shop!=="string"||!shop.trim()||shop.length>100||typeof item!=="string"||item.length>100)
            return send(400,{error:"店家或品項格式錯誤"});
          if(!externalAiEnabled())return send(200,{status:"not_configured",items:[]});
          return send(200,await lookupPublicMenu(shop,{item}));
        }catch(e){return send(503,{error:e.message});}
      }
      if(req.method==="POST"&&url.pathname==="/api/agent/plan"){
        try{
          let body="";for await(const chunk of req){body+=chunk;if(body.length>10000)return send(413,{error:"內容過長"});}
          const d=JSON.parse(body);
          if(!validCoordinates(d.lat,d.lon)||typeof d.text!=="string"||!d.text.trim()||d.text.length>1000)
            return send(400,{error:"需求格式錯誤"});
          let sourceStatus="unavailable";
          const result=await runAgent({text:d.text,...(demoMode||!externalAiEnabled()?{model:async()=>null}:{}),previous:{budget:Number.isFinite(d.budget)&&d.budget>0?d.budget:200,
            hard:stringList(d.hard)},
            search:async intent=>{
              const query=[intent.brand,intent.query||intent.category].filter(Boolean).join(" ");
              const data=await menuSearch({lat:d.lat,lon:d.lon,query,popular:false,budget:intent.budget,hard:intent.hard,disliked:stringList(d.disliked),liked:stringList(d.liked)});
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
          return send(200,await menuSearch({...d,hard:stringList(d.hard),disliked:stringList(d.disliked),liked:stringList(d.liked)}));
        }catch(e){return send(503,{error:e.message});}
      }
      if(req.method==="POST"&&["/api/quotes","/api/orders"].includes(url.pathname)){
        try{
          let body="";for await(const chunk of req){body+=chunk;if(body.length>10000)return send(413,{error:"內容過長"});}
          const data=JSON.parse(body);
          if(demoMode&&url.pathname==="/api/quotes"&&(data.mode!=="simulation"||!demoMenu.some(x=>x.channel===data.channel&&x.shopCode===data.shopCode&&x.shop===data.shop&&x.name===data.item)))return send(400,{error:"示範模式僅允許已列出的測試餐點及模擬訂單"});
          const result=url.pathname==="/api/quotes"?await orders.quote(data):await orders.submit(data.quoteId,data.confirmed===true);
          return send(200,result);
        }catch(e){return send(400,{error:e.message});}
      }
      if(req.method==="GET"&&url.pathname==="/api/shops/search"){
        const lat=Number(url.searchParams.get("lat")),lon=Number(url.searchParams.get("lon"));
        const query=url.searchParams.get("query")?.trim()||"";
        if(!url.searchParams.get("lat")?.trim()||!url.searchParams.get("lon")?.trim()||
          !validCoordinates(lat,lon)||!query||query.length>100)return send(400,{error:"搜尋條件格式錯誤"});
        if(demoMode)return send(200,{status:"unavailable",shops:[]});
        try{
          const result=await foodpandaSearch(lat,lon,query);
          return send(200,{status:"connected",query,shops:normalizePartnerShops(result,"foodpanda")
            .map(s=>({...s,dataSource:"real",dataSourceLabel:"Foodpanda 搜尋結果"})),fetchedAt:result.fetchedAt});
        }catch{return send(200,{status:"unavailable",query,shops:[]});}
      }
      if(req.method==="GET"&&url.pathname==="/api/shops"){
        const lat=Number(url.searchParams.get("lat")),lon=Number(url.searchParams.get("lon"));
        if(!url.searchParams.get("lat")?.trim()||!url.searchParams.get("lon")?.trim()||!validCoordinates(lat,lon))return send(400,{error:"位置格式錯誤"});
        if(demoMode)return send(200,{shops:demoShops,comparisons:[],sources:{foodpanda:"test",uberEats:"test"},demo:true});
        return send(200,await collectProviders(lat,lon,{foodpanda:nearby}));
      }
      if(req.method==="POST"&&url.pathname==="/api/interpret"){
        let body="";for await(const chunk of req){body+=chunk;if(body.length>4000)return send(413,{error:"內容過長"});}
        const data=JSON.parse(body);
        if(typeof data.text!=="string"||!data.text.trim()||data.text.length>1000)return send(400,{error:"需求格式錯誤"});
        return send(200,demoMode?{...parseRequest(data.text),model:"local"}:await interpretRequest(data.text,data.local?"":undefined));
      }
      if(req.method==="GET"&&files.has(url.pathname)){
        const file=files.get(url.pathname);
        const mime=file.endsWith(".html")?"text/html":file.endsWith(".css")?"text/css":file.endsWith(".json")?"application/json":"text/javascript";
        res.writeHead(200,{"Content-Type":mime+"; charset=utf-8"});return res.end(await readFile(new URL(file,import.meta.url)));
      }
      send(404,{error:"找不到頁面"});
    }catch{send(503,{error:"服務暫時無法使用"});}
  });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  createApp().listen(Number(process.env.PORT||3000),listenHost(),()=>console.log("食刻服務已啟動"));
}






