import {liveFoodSuggestions,describeWeather,mealRecommendationContext} from "./agent-logic.mjs";
import {evaluateAlarm,classifyEvent} from "./src/alarm.mjs";
import {recordFeedback} from "./src/learning.mjs";
import {orderSteps,orderStatusProgress,orderIconPaths} from "./src/order-progress.mjs";
import {nutritionReferences,nutritionSource} from "./src/nutrition.mjs";
import {readChatHistory,writeChatHistory} from "./src/chat-history.mjs";
import {createSyncClient} from "./src/sync-client.mjs";
import {mapsSearchUrl,shopMatchStrength,foodpandaSearchUrl} from "./agent-logic.mjs";
import {createMuseChatFlow} from "./muse-chat.mjs";
import {intentOf,rankNearby,makeRequest,learnFeedback,withDeadline,locationErrorMessage,distanceMeters,mealWindow,parseCalendar,reminderDecision,inQuietTime,mealGreeting,greetingChoices,validateSettings,mealTimeOptions,foodChoiceOptions,simulationMenuOptions,formatDeliveryAddress} from "./agent-logic.mjs";
import {menuSearchSuggestions} from "./agent-logic.mjs";
import {verifiedShopChoices} from "./agent-logic.mjs";
import {platformShopLink} from "./agent-logic.mjs";
import {publicReferenceChoices} from "./agent-logic.mjs";
import {demoOrderCommand,feedbackPenalty,mealFeedback,updateDemoPenalties,isDeliveredStatus,updateShopPreference,rebuildShopPreferences,compareShopPreference,mealPrompt,isSocialGreeting,orderProgressMessage,isGeneralRecommendation,distinctShops} from "./agent-logic.mjs";
import {estimateMealCost,mealCostBreakdown} from "./agent-logic.mjs";
function costRange(low,high){
 const format=n=>Number(n).toLocaleString("en-US",{maximumFractionDigits:2});
 return "NT$ "+format(low)+(low===high?"":"–"+format(high));
}
import {buildMuseHandoff} from "./src/handoff.mjs";
const thread=document.querySelector("#thread"),quick=document.querySelector("#quick"),input=document.querySelector("#input"),context=document.querySelector("#context");
const demoInfo=await fetch("/api/demo/info",{signal:AbortSignal.timeout(3000)}).then(r=>r.ok?r.json():null).catch(()=>null);
const demoMode=demoInfo?.enabled===true;
const storageKey=demoMode?"pfa-agent-demo":"pfa-agent";
const sync=createSyncClient({storage:localStorage,key:storageKey});
if(!demoMode)await sync.restore();
if(demoMode){
 const banner=document.createElement("div");banner.className="demo-banner";banner.setAttribute("role","status");
 banner.textContent="離線展示模式｜所有店家、地址、金額與訂單均為測試資料，不會下單或扣款。";
 document.querySelector("header").after(banner);
 document.querySelector(".location-note").textContent="使用示範地址與測試菜單，不需要定位、API 金鑰或真實付款資訊。";
}
let saved=null;
try{saved=JSON.parse(localStorage.getItem(storageKey)||"null");}catch{/* Recover from invalid local settings. */}
const defaults={hard:[],active:true,times:["08:30","12:00","18:00","22:00","15:00"],budget:200,records:[],closed:{}};
const prefs={...defaults,...(saved&&typeof saved==="object"&&!Array.isArray(saved)?saved:{})};
for(const key of ["hard","records","times","liked","disliked","events"]){
 if(!Array.isArray(prefs[key]))prefs[key]=defaults[key]||[];
}
if(prefs.times.length<4||prefs.times.length>5)prefs.times=defaults.times;
if(!Number.isFinite(prefs.budget)||prefs.budget<=0)prefs.budget=defaults.budget;
if(!prefs.closed||typeof prefs.closed!=="object"||Array.isArray(prefs.closed))prefs.closed={};
let coords=null,weather="天氣取得中",lastIntent={},lastShops=[],selected=null,lastCheck=0,home=false,place="",providerStatus="",shopCache=null,currentAddress="";
let demoOrder=null,demoTimer=null;
let liveShops=[],liveMenu=[],liveSuggestionRequest=0,foodFilter={};
const watching=new Set();
const aiHistory=[];
const connection=document.createElement("details");connection.className="connection-status";
const connectionLabel=document.createElement("summary");connectionLabel.textContent="連線狀態";connection.append(connectionLabel);document.querySelector("#workspace-tools").append(connection);
const aiStatus=document.createElement("small");aiStatus.setAttribute("role","status");aiStatus.textContent="Gemini 待連線";connection.append(aiStatus);
const aiRetry=document.createElement("button");aiRetry.type="button";aiRetry.textContent="重試 Gemini 連線";connection.append(aiRetry);
async function refreshAiStatus(){
 aiStatus.textContent="Gemini 連線檢查中…";aiRetry.disabled=true;
 try{
  const r=await fetch("/api/ai/status",{signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error();
  const data=await r.json();
  connection.dataset.state=data.status==="connected"?"connected":"offline";
  const labels={disabled:"本機規則模式，外部 AI 已關閉",connected:"Gemini 已連線",not_configured:"伺服器未讀到 Gemini 金鑰，請在啟動視窗設定後重啟",
   access_denied:"Gemini 拒絕存取，請確認金鑰與模型權限",rate_limited:"Gemini 額度或速率受限",
   model_unavailable:"Gemini 模型無法使用",unavailable:"Gemini 連線失敗，請確認網路與模型"};
  aiStatus.textContent=(labels[data.status]||"Gemini 狀態未知")+(data.model?" · "+data.model:"");
 }catch{connection.dataset.state="offline";aiStatus.textContent="無法檢查 Gemini，請確認伺服器已重新啟動。";}
 finally{aiRetry.disabled=false;}
}
aiRetry.onclick=refreshAiStatus;if(demoMode){aiStatus.textContent="離線展示：本機規則，未使用 Gemini";aiRetry.hidden=true;}else refreshAiStatus();
prefs.liked ||= [];prefs.disliked ||= [];prefs.closed ||= {};prefs.events ||= [];prefs.seen ||= {};
const chatKey=storageKey+"-chat";
const conversationLog=readChatHistory(localStorage,chatKey);
aiHistory.push(...conversationLog.slice(-6).map(m=>({role:m.mine?"user":"assistant",text:m.text})));
const save=()=>{localStorage.setItem(storageKey,JSON.stringify(prefs));sync.markDirty();};
if(!prefs.shopPreferences){prefs.shopPreferences=rebuildShopPreferences(prefs.records);save();}
if(prefs.times?.length===4){prefs.times.push("15:00");save();}
if(prefs.times?.[0]==="08:00"&&!prefs.breakfastScheduleUpdated){
 prefs.times[0]="08:30";prefs.breakfastScheduleUpdated=true;save();
}
function renderBubble(text,mine=false){const el=document.createElement("div");el.className="bubble"+(mine?" mine":"");el.textContent=text;thread.append(el);thread.scrollTop=thread.scrollHeight;}
function say(text,mine=false){
 conversationLog.push({text:String(text),mine});
 if(conversationLog.length>200)conversationLog.splice(0,conversationLog.length-200);
 writeChatHistory(localStorage,chatKey,conversationLog);sync.markDirty();renderBubble(text,mine);
}
if(!demoMode&&!new URLSearchParams(location.search).has("quote")){
 const panel=document.createElement("details");panel.className="connection-status";
 const title=document.createElement("summary");title.textContent="跨瀏覽器同步";panel.append(title);
 const note=document.createElement("p");note.textContent="啟用後會將最近 200 則文字聊天與飲食設定傳到伺服器。請保密同步碼，知道同步碼的人可以讀取及修改資料。";panel.append(note);
 const status=document.createElement("p");status.setAttribute("role","status");panel.append(status);
 const code=document.createElement("input");code.type="password";code.placeholder="輸入其他瀏覽器的同步碼";code.setAttribute("aria-label","同步碼");code.autocomplete="off";panel.append(code);
 const update=()=>{
  status.textContent=sync.status==="conflict"?"其他瀏覽器已更新。請載入伺服器版本以繼續同步。":
   sync.status==="offline"?"同步暫時無法連線，本機資料已保留。":sync.state?"已連結 · "+(sync.state.dirty?"等待同步":"已同步")+(sync.state.persistence==="local"?" · 伺服器本機儲存，重新部署可能遺失":" · 資料庫儲存"):"尚未啟用同步";
  create.hidden=Boolean(sync.state);connect.hidden=Boolean(sync.state);code.hidden=Boolean(sync.state);
  reveal.hidden=load.hidden=disconnect.hidden=!sync.state;
 };
 const run=async fn=>{try{await fn();}catch{status.textContent="同步失敗，請確認同步碼及伺服器狀態。";}};
 const create=button("建立同步碼",()=>run(async()=>{if(!confirm("允許將聊天與飲食設定儲存至伺服器？"))return;await sync.create();update();}),panel);
 const connect=button("連結現有同步碼",()=>run(async()=>{if(!confirm("載入同步資料將取代本機的同步設定與聊天；原資料會保留本機備份。"))return;await sync.connect(code.value.trim());location.reload();}),panel);
 const output=document.createElement("input");output.readOnly=true;output.type="text";output.hidden=true;output.setAttribute("aria-label","私人同步碼");panel.append(output);
 const reveal=button("顯示同步碼",()=>{output.value=sync.state.code;output.hidden=false;output.select();},panel);
 const load=button("載入伺服器版本",()=>run(async()=>{if(!confirm("確定以伺服器版本取代本機同步資料？"))return;await sync.connect(sync.state.code);location.reload();}),panel);
 const disconnect=button("停止同步",()=>{sync.disconnect();output.value="";output.hidden=true;update();},panel);
 document.querySelector("#workspace-tools").append(panel);panel.addEventListener("toggle",update);setInterval(()=>{if(panel.open)update();},3000);
 window.addEventListener("online",()=>sync.push());setInterval(()=>sync.push(),30000);update();
}
if(!new URLSearchParams(location.search).has("quote")){
 for(const message of conversationLog)renderBubble(message.text,message.mine);
 const historyControls=document.createElement("details");historyControls.className="connection-status";
 const label=document.createElement("summary");label.textContent="聊天紀錄";historyControls.append(label);
 const note=document.createElement("small");note.textContent="最近 200 則文字訊息保存在此瀏覽器。清除紀錄不會變更飲食設定。";historyControls.append(note);
 const clear=document.createElement("button");clear.type="button";clear.textContent="清除聊天紀錄";
 clear.onclick=()=>{if(!window.confirm("確定清除此瀏覽器的聊天紀錄？"))return;
  conversationLog.length=0;aiHistory.length=0;writeChatHistory(localStorage,chatKey,[]);sync.markDirty();thread.replaceChildren();historyControls.open=false;};
 historyControls.append(clear);document.querySelector("#workspace-tools").prepend(historyControls);
}
const toolsMenu=document.querySelector("#workspace-tools-menu");
const compactWorkspace=window.matchMedia("(max-width: 900px)");
toolsMenu.open=!compactWorkspace.matches;
compactWorkspace.addEventListener("change",()=>{toolsMenu.open=!compactWorkspace.matches;});
document.addEventListener("click",event=>{
 if(compactWorkspace.matches&&toolsMenu.open&&!toolsMenu.contains(event.target))toolsMenu.open=false;
});
for(const nav of document.querySelectorAll("[data-nav]"))nav.addEventListener("click",()=>{
 const view=nav.dataset.nav;
 if(view==="settings"){settings();return;}
 for(const b of document.querySelectorAll("[data-nav]"))b.removeAttribute("aria-current");
 nav.setAttribute("aria-current","page");
 if(view==="nearby"){const picker=document.querySelector("#food-picker");picker.open=true;picker.querySelector("summary").focus();}
 else{thread.scrollTop=thread.scrollHeight;document.querySelector("#input").focus();}
});
for(const prompt of document.querySelectorAll("[data-prompt]"))prompt.addEventListener("click",()=>{
 document.querySelector('[data-nav="chat"]').click();send(prompt.dataset.prompt);
});
function button(label,fn,parent=quick){const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;parent.append(b);return b;}
function choices(items){quick.replaceChildren();for(const [label,fn] of items)button(label,fn);}
function externalLink(label,url,parent){
 const a=document.createElement("a");a.textContent=label;a.href=url;a.target="_blank";a.rel="noopener noreferrer";parent.append(a);
}
if(!demoMode){
 const attribution=document.createElement("span");
 attribution.append(" 天氣資料 ");
 externalLink("中央氣象署","https://opendata.cwa.gov.tw/",attribution);
 attribution.append(" / ");
 externalLink("Open-Meteo","https://open-meteo.com/",attribution);
 document.querySelector(".location-note").append(attribution);
}
function localArea(){
 return currentAddress.match(/^.{2,3}[市縣].{1,4}[區鄉鎮市]/)?.[0]||"";
}
function showMapsSearch(query){
 const line=document.createElement("div");line.className="shop-links";
 externalLink("在 Google 地圖搜尋「"+query+"」",mapsSearchUrl(query,localArea()),line);thread.append(line);
}
function showFoodpandaSearchLink(query){
 if(!coords||!query)return;
 const line=document.createElement("div");line.className="shop-links platform-search-link";
 externalLink("在 Foodpanda 搜尋「"+query+"」",foodpandaSearchUrl(query,coords),line);
 thread.append(line);
}
let placeSearchVersion=0;
async function showGooglePlaces(query,version,showNotice=false){
 if(demoMode||!coords||!query)return;
 try{
  const params=new URLSearchParams({lat:coords.lat,lon:coords.lon,query});
  const response=await fetch("/api/google-places?"+params,{signal:AbortSignal.timeout(12000)});
  if(!response.ok)return;const data=await response.json();if(version!==placeSearchVersion)return;
  if(data.status!=="ok"){
   if(showNotice||data.status!=="not_configured"){const note=document.createElement("p");note.className="bubble";
    const messages={not_configured:"Google Maps 店家搜尋尚未設定金鑰，可使用地圖搜尋連結。",
     invalid_key:"Google Maps 金鑰無效，請檢查 Render 的設定。",api_disabled:"請確認 Google Places API (New) 已啟用。",
     billing_required:"Google 回報帳務設定不符，請確認使用的是 Maps Demo Key。",
     key_restricted:"Google 拒絕此金鑰的伺服器請求，請檢查金鑰限制。",
     quota_exceeded:"Google Maps 搜尋額度已用完，請稍後再試。",limit:"今日應用程式的 Google 搜尋上限已達。",
     invalid_request:"Google Maps 搜尋請求格式有誤，請檢查服務設定。"};
    note.textContent=messages[data.status]||"Google Maps 店家搜尋暫時無法使用。";thread.append(note);}
   return;
  }
  if(!data.items?.length)return;
  const group=document.createElement("section");group.className="option google-places";
  const title=document.createElement("strong");title.textContent="Google Maps · 附近店家";group.append(title);
  for(const p of data.items){
   const row=document.createElement("div");row.className="shop-links";
   const text=document.createElement("span");text.textContent=[p.name,p.address,p.distanceKm+" km",p.matchBasis==="place_type"?"店家類型符合，品項請確認":
    p.matchBasis==="search_result"?"Google 搜尋相關，是否販售此品項尚未確認":"品項供應請確認",
    p.openNow===true?"營業中":p.openNow===false?"目前未營業":"營業時間未知",
    p.delivery===true?"提供外送":p.delivery===false?"未提供外送":"外送資訊未知",
    p.takeout===true?"可外帶":""].filter(Boolean).join(" · ");row.append(text);
   externalLink("查看 Google Maps",p.url||mapsSearchUrl(p.name,localArea()),row);
   for(const a of p.attributions||[]){const credit=document.createElement("small");credit.textContent=a.provider;row.append(credit);}
   group.append(row);
  }
  thread.append(group);
 }catch{/* The other sources remain available. */}
}
async function showOsmPlaces(query,version,platformShops=[]){
 if(demoMode||!coords||!query)return;
 try{
  const params=new URLSearchParams({lat:coords.lat,lon:coords.lon,query});
  const response=await fetch("/api/places?"+params,{signal:AbortSignal.timeout(12000)});
  if(!response.ok)return;const data=await response.json();if(version!==placeSearchVersion)return;
  const items=(data.items||[]).filter(p=>!platformShops.some(s=>s.name===p.name||s.name.startsWith(p.name+" "))).slice(0,3);
  if(!items.length)return;
  const group=document.createElement("section");group.className="option";
  const title=document.createElement("strong");title.textContent="其他附近店家 · OpenStreetMap";group.append(title);
  const note=document.createElement("p");note.textContent="地圖店家資料，營業時間、品項與外送服務需另行確認。";group.append(note);
  for(const p of items){
   const row=document.createElement("div");row.className="shop-links";
   const text=document.createElement("span");text.textContent=p.name+" · "+p.distanceKm+" km · "+p.address;row.append(text);
   externalLink("查看地圖",p.url,row);externalLink("Google 地圖",mapsSearchUrl(p.name,localArea()),row);group.append(row);
  }
  externalLink("© OpenStreetMap contributors","https://www.openstreetmap.org/copyright",group);thread.append(group);
 }catch{/* Map data is supplementary. */}
}
function appendNutrition(parent,text){
 const refs=nutritionReferences(text);if(!refs.length)return;
 const panel=document.createElement("div");panel.className="nutrition-reference";
 const title=document.createElement("strong");title.textContent="食材營養參考 · 每 100 克";panel.append(title);
 for(const f of refs){
  const row=document.createElement("p");
  row.textContent=f.name+" · "+f.kcal+" kcal · 蛋白質 "+f.protein+" g · 脂肪 "+f.fat+" g";panel.append(row);
 }
 const note=document.createElement("small");note.textContent="食藥署樣本值，實際餐點依配方與份量而異。";panel.append(note);
 externalLink("資料來源",nutritionSource,panel);parent.append(panel);
}
const orderProgressCards=new Map();
function showOrderProgress(key,status,mode){
 let entry=orderProgressCards.get(key);
 const atBottom=thread.scrollHeight-thread.scrollTop-thread.clientHeight<60;
 if(!entry||!entry.card.isConnected){
  const card=document.createElement("section");card.className="order-progress";
  card.setAttribute("aria-label",(mode==="simulation"?"模擬":"正式")+"訂單進度");
  card.setAttribute("aria-live","polite");thread.append(card);
  entry={card,status:null};orderProgressCards.set(key,entry);
 }
 if(entry.status===status)return;
 entry.status=status;
 const card=entry.card,progress=orderStatusProgress(status);
 const title=document.createElement("strong");title.textContent=(mode==="simulation"?"模擬":"正式")+"訂單進度";
 const current=document.createElement("p");current.className="order-current";current.textContent=status;
 const icon=name=>{
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");
  svg.innerHTML=orderIconPaths[name]||orderIconPaths.unknown;return svg;
 };
 card.replaceChildren(title,current);
 if(progress.kind==="progress"){
  const list=document.createElement("ol");list.className="order-steps";
  orderSteps.forEach((step,index)=>{
   const li=document.createElement("li"),symbol=document.createElement("span"),label=document.createElement("span");
   li.dataset.progress=index===progress.index?"active":index<progress.index?"done":"upcoming";
   if(index===progress.index)li.setAttribute("aria-current","step");
   symbol.className="order-symbol";symbol.append(icon(step.icon));label.textContent=step.label;
   li.append(symbol,label);list.append(li);
  });card.append(list);
 }else{
  card.classList.add("order-status-message");
  current.prepend(icon(progress.kind==="unknown"?"unknown":"alert"));
 }
 if(progress.kind==="progress")card.classList.remove("order-status-message");
 if(atBottom)thread.scrollTop=thread.scrollHeight;
}
const museChat=createMuseChatFlow({say,button,thread});
if(demoMode){
 button("展示用餐提醒",()=>{
  if(watching.size||document.querySelector("dialog[open]")){say("請先完成目前的展示步驟。");return;}
  const now=new Date();now.setHours(12,0,0,0);
  const d=evaluateAlarm({active:true,times:["08:30","12:00","18:00","22:00","15:00"],closed:{}},now);
  if(d){say("【模擬提醒】"+d.message);choices([["幫我推薦",()=>send("想吃咖哩")],["我吃過了",()=>{say("已確認示範午餐，這次不再提醒。");choices([]);}]]);}
 },document.querySelector(".demo-banner"));
}

function updateContext(){
 const floor=prefs.deliveryFloorAddress===currentAddress?(prefs.deliveryFloor||""):"";
 const position=coords?(currentAddress||place||"已定位")+(floor?" · "+floor:""):"尚未定位";
 context.textContent=new Date().toLocaleTimeString("zh-TW",{hour:"2-digit",minute:"2-digit"})+" · "+position+" · "+weather+(providerStatus?" · "+providerStatus:"");
}
let locationAttempt=0;
function clearLiveSuggestions(){
 liveSuggestionRequest++;liveShops=[];liveMenu=[];renderFoodChoices(foodFilter);
}

async function locate(){
 if(demoMode){
  coords={lat:demoInfo.lat,lon:demoInfo.lon};currentAddress=demoInfo.address;weather=demoInfo.weather;providerStatus="測試店家";updateContext();check();return;
 }
 const attempt=++locationAttempt;
 coords=null;clearLiveSuggestions();
 weather="正在定位";currentAddress="";updateContext();
 try{
  if(!navigator.geolocation)throw new Error("定位不可用");
  const p=await withDeadline(()=>new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:20000,maximumAge:0,enableHighAccuracy:true})),30000);
  if(attempt!==locationAttempt)return;
  coords={lat:p.coords.latitude,lon:p.coords.longitude};place="";weather="正在取得天氣";updateContext();
  const current={...coords};
  loadShops(current).catch(()=>{});
  const weatherTask=()=>refreshWeather(current,attempt);
  const placeTask=async()=>{
   try{
    const q=new URLSearchParams({lat:current.lat,lon:current.lon,format:"jsonv2",zoom:"18","accept-language":"zh-TW"});
    const r=await fetch("https://nominatim.openstreetmap.org/reverse?"+q,{signal:AbortSignal.timeout(8000)});
    if(!r.ok)throw Error();const d=await r.json();const ad=d.address||{};
    if(attempt!==locationAttempt)return;
    place=[ad.city||ad.town||ad.county,ad.city_district||ad.suburb||ad.quarter].filter(Boolean).join(" ");
    currentAddress=typeof d.display_name==="string"?d.display_name:"";
    updateContext();
   }catch{/* 座標仍可顯示 */}
  };
  await Promise.all([weatherTask(),placeTask()]);check();
 }catch(err){
  if(attempt!==locationAttempt)return;
  const reason=locationErrorMessage(err?.code);
  weather=reason;updateContext();say(reason);manual();
 }
}
document.querySelector("#locate").onclick=locate;
const manualLocationButton=document.createElement("button");
manualLocationButton.type="button";manualLocationButton.textContent="輸入地址";
manualLocationButton.onclick=manual;document.querySelector("#locate").after(manualLocationButton);
function dialog(title,fields,onSubmit,setup){
 const d=document.createElement("dialog"),form=document.createElement("form");const h=document.createElement("h2");h.textContent=title;d.append(h);d.append(form);
 const controls={};
 for(const [key,label,value,type="text",options=[]] of fields){const l=document.createElement("label");l.textContent=label;const el=document.createElement(type==="select"?"select":"input");if(type==="select"){for(const option of options){const o=document.createElement("option");o.value=option;o.textContent=option||"請選擇品項";el.append(o);}}else{el.type=type;if(options.length){const list=document.createElement("datalist");list.id="suggest-"+key;for(const value of options){const opt=document.createElement("option");opt.value=value;list.append(opt);}el.setAttribute("list",list.id);l.append(list);}}if(type==="checkbox"){el.checked=Boolean(value);}if(type==="number")el.step="any";el.value=value??"";el.required=type!=="checkbox"&&!["hard","custom","disliked","liked","floor","rememberFloor"].includes(key);l.append(el);form.append(l);controls[key]=el;}
 if(setup)setup(controls,form);
 const actions=document.createElement("div");actions.className="actions";form.append(actions);
 const submit=document.createElement("button");submit.type="submit";submit.textContent="確認";actions.append(submit);
 button("取消",()=>d.close(),actions);
 form.onsubmit=async e=>{e.preventDefault();if(submit.disabled)return;submit.disabled=true;const values=Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,v.type==="checkbox"?v.checked:v.value]));try{await onSubmit(values);d.close();}catch(err){const msg=form.querySelector(".form-error")||document.createElement("p");msg.className="form-error";msg.setAttribute("role","alert");msg.textContent=err.message;form.prepend(msg);}finally{submit.disabled=false;}};
 d.onclose=()=>d.remove();document.body.append(d);d.showModal();
}
function manual(){
 if(demoMode){locate();say("展示模式使用固定測試地址。");return;}
 dialog("輸入所在地址",[
  ["city","縣市（例如桃園市）",""],["district","行政區（例如中壢區）",""],
  ["road","路／街及段（例如中北路）",""],["number","門牌（例如 200 號）",""],
  ["floor","樓層／房號（選填）",""]
 ],async v=>{
  const base=[v.city,v.district,v.road,v.number].map(x=>x.trim()).join("");
  if([v.city,v.district,v.road,v.number].some(x=>!x.trim()))throw Error("請填寫完整地址。");
  const response=await fetch("/api/address/search",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({city:v.city,district:v.district,road:v.road,number:v.number})});
  const data=await response.json();if(!response.ok)throw Error(data.error||"地址查詢失敗。");
  if(!data.results.length)throw Error("找不到這個門牌，請確認縣市、行政區與路名。");
  say("找到地址候選，請選擇正確位置。");
  choices(data.results.map(r=>[r.label,()=>{
   locationAttempt++;clearLiveSuggestions();coords={lat:r.lat,lon:r.lon};place=base;currentAddress=base;
   prefs.deliveryFloor=v.floor.trim();prefs.deliveryFloorAddress=base;save();
   weather="正在取得天氣";updateContext();refreshWeather();loadShops(coords).catch(()=>{});
   say("已設定位置："+base+(v.floor?" "+v.floor:""));choices([]);
  }]));
 });
}
function settings(){
 const d=document.createElement("dialog");d.className="friendly-settings";
 const form=document.createElement("form");d.append(form);
 const heading=document.createElement("h2");heading.textContent="幫你記住飲食偏好";form.append(heading);
 const intro=document.createElement("p");intro.textContent="點選符合你的選項，可複選，也可以略過。之後隨時能修改。";form.append(intro);
 const selections={};
 const groups=[
  ["hard","不能吃／過敏原","這些會優先排除，請選確定不能吃的食物。",["花生","堅果","牛奶","蛋","小麥","大豆","魚類","甲殼類","牛肉","豬肉","羊肉"]],
  ["disliked","不喜歡的食物","幫你避開不愛吃的食物。",["香菜","洋蔥","芹菜","茄子","菇類","內臟","肥肉","辣椒"]],
  ["liked","喜歡的口味","選填。沒有選擇時會依附近店家評價與距離推薦。",["清淡","重口味","辣味","日式","台式","韓式","義式","咖哩","素食","高蛋白"]]
 ];
 for(const [key,title,hint,options] of groups){
  selections[key]=new Set(prefs[key]||[]);
  const section=document.createElement("fieldset"),legend=document.createElement("legend"),p=document.createElement("p"),chips=document.createElement("div");
  legend.textContent=title;p.textContent=hint;chips.className="chips";section.append(legend,p,chips);form.append(section);
  const buttons=new Map();
  const add=value=>{
   if(buttons.has(value))return;
   const b=document.createElement("button");b.type="button";b.textContent=value;
   const paint=()=>{b.setAttribute("aria-pressed",String(selections[key].has(value)));};
   b.onclick=()=>{selections[key].has(value)?selections[key].delete(value):selections[key].add(value);paint();};
   buttons.set(value,b);chips.append(b);paint();
  };
  [...new Set([...options,...selections[key]])].forEach(add);
  const more=document.createElement("details"),summary=document.createElement("summary"),custom=document.createElement("input"),plus=document.createElement("button");
  summary.textContent="其他選項";custom.placeholder="輸入食物或口味";custom.maxLength=30;plus.type="button";plus.textContent="加入";
  plus.onclick=()=>{const value=custom.value.trim();if(!value)return;selections[key].add(value);add(value);const chip=buttons.get(value);chip.setAttribute("aria-pressed","true");custom.value="";more.open=false;};
  more.append(summary,custom,plus);section.append(more);
 }
 const budgetSection=document.createElement("fieldset"),bl=document.createElement("legend"),bc=document.createElement("div");bl.textContent="每餐預算";bc.className="chips";budgetSection.append(bl,bc);form.append(budgetSection);
 let budget=prefs.budget;
 const budgetButtons=[];
 for(const n of [...new Set([100,150,200,250,300,500,budget])].sort((a,b)=>a-b)){
  const b=document.createElement("button");b.type="button";b.textContent="NT$ "+n;budgetButtons.push([n,b]);
  b.onclick=()=>{budget=n;budgetButtons.forEach(([v,el])=>el.setAttribute("aria-pressed",String(v===budget)));};
  b.setAttribute("aria-pressed",String(n===budget));bc.append(b);
 }
 const mealSection=document.createElement("fieldset"),ml=document.createElement("legend");ml.textContent="用餐時間";mealSection.append(ml);form.append(mealSection);
 const times=[];
 prefs.times.forEach((t,i)=>{
  const label=document.createElement("label");label.textContent=["早餐","午餐","晚餐","宵夜","點心"][i];
  const select=document.createElement("select");
  const choices=mealTimeOptions(t);
  choices.forEach(v=>{const o=document.createElement("option");o.value=v;o.textContent=v;select.append(o);});
  select.value=t;times.push(select);label.append(select);mealSection.append(label);
 });
 const activeLabel=document.createElement("label"),active=document.createElement("input");active.type="checkbox";active.checked=prefs.active;
 activeLabel.append(active,document.createTextNode(" 開啟主動關心"));form.append(activeLabel);
 const actions=document.createElement("div");actions.className="actions";const saveButton=document.createElement("button");saveButton.textContent="儲存設定";saveButton.type="submit";actions.append(saveButton);button("取消",()=>d.close(),actions);form.append(actions);
 form.onsubmit=e=>{
  e.preventDefault();const values=times.map(t=>t.value),error=validateSettings(budget,values);
  if(error){let msg=form.querySelector(".form-error");if(!msg){msg=document.createElement("p");msg.className="form-error";msg.setAttribute("role","alert");form.prepend(msg);}msg.textContent=error;return;}
  for(const key of ["hard","disliked","liked"])prefs[key]=[...selections[key]];
  prefs.budget=budget;prefs.active=active.checked;prefs.times=values;prefs.setupComplete=true;
  delete prefs.quietStart;delete prefs.quietEnd;save();d.close();say("已記住你的飲食偏好。");
 };
 d.onclose=()=>d.remove();document.body.append(d);d.showModal();
}
document.querySelector("#settings").onclick=settings;
async function search(text,aiQuery){
 const placeVersion=++placeSearchVersion;
 let intent=intentOf(text);
 const general=isGeneralRecommendation(text);
 if(general){intent={category:"",brand:"",budget:intent.budget};}
 let resolvedText=text;
 if(aiQuery&& !intent.category&&!intent.brand&&!intent.query){
  const parsed=intentOf("想吃"+aiQuery);
  intent={...parsed,query:parsed.query||(!parsed.category&&!parsed.brand?aiQuery:""),budget:intent.budget};
  resolvedText=text+" "+aiQuery;
 }
 if(!general&&aiQuery===undefined){
  try{
   const r=await fetch("/api/interpret",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text})});
   if(r.ok){
    const v=await r.json();
    if(["remote","gemini"].includes(v.model)&&v.query&&!intent.category&&!intent.brand&&!intent.query){
     const parsed=intentOf("想吃"+v.query);
     intent={...parsed,query:parsed.query||(!parsed.category&&!parsed.brand?v.query:""),budget:intent.budget||v.budget};
     resolvedText=text+" "+v.query;
    }
   }
  }catch{/* Continue with local intent rules. */}
 }
 if(text==="幫我找附近餐點")intent.category="";
 if(!general&&!intent.category&&!intent.brand&&!intent.query&&/^[\p{L}\p{N}]{2,20}$/u.test(text.trim())&&!/你好|謝謝|不知道|哈{2,}/.test(text)){intent.query=text.trim();}
 if(!general&&!intent.category&&!intent.brand&&!intent.query&&text!=="幫我找附近餐點"){say("我還不確定你想吃什麼。可以說「想喝紅茶」或「找午餐便當」。");choices([["找午餐",()=>send("想吃午餐")],["找飲料",()=>send("想喝飲料")]]);return;}
 lastIntent=intent;selected=null;lastShops=[];renderFoodChoices(intent);
 let generalData=null,generalShops=[];
 if(general&&coords){
  try{
   generalData=await loadShops(coords);
   generalShops=rankNearby(generalData.shops,{},intent.budget||prefs.budget,prefs.records,
    {...prefs,contextTerms:mealRecommendationContext(new Date(),prefs.times,weather.includes("雨")).terms});
  }catch{/* The configured Muse source can still be used. */}
 }
 // 預設使用已設定的 Muse Uber Eats，明確指定 Foodpanda 則保留舊搜尋。
 if(!generalShops.length&&!demoMode&&(!intent.query||/uber\s*eats/i.test(text))&&!/foodpanda|熊貓/i.test(text)&&await museChat.enabled()){
  if(!currentAddress){say("請先確認本次配送地址，再告訴我想吃什麼。");manual();return;}
  selected=null;lastShops=[];
  const query=general?"推薦符合預算的營業餐點":
    (aiQuery||resolvedText).replace(/[\r\n\t]+/g," ").trim().slice(0,180);
  const budget=Math.round(intent.budget||prefs.budget||200);
  const address=String(currentAddress).trim();
  if(!window.confirm("允許飯糰助理將以下查詢需求送往 Render 與 Muse？\n需求："+query+
    "\n預算 NT$ "+budget+"\n配送地址："+address+"\n僅搜尋真實菜單，不下單、不付款。資料預計保留 24 小時。")){
    say("好的，未送出查詢需求。");return;}
  await museChat.startSearch({query,budget,address});return;
 }
 if(!coords){say("請先完成定位，我才能查附近店家。");manual();return;}
 try{
 const menuQuery=general?"":(/口渴|好渴|很渴|有點渴|超渴|渴了|嘴巴好乾|喉嚨好乾/.test(text)?"飲料":text.replace(/我要吃|我想吃|想吃|想喝|幫我訂|幫我找|我要|想找|搜尋|推薦|預算\s*\d+\s*元?/g," ").replace(/[，。！？,]/g," ").trim()).replace(/麥當勞|摩斯漢堡|星巴克/g," $& ");
 const menu=general?"fallback":await searchMenu(menuQuery,general,resolvedText);
 if(menu==="shown"){if(intent.query){showFoodpandaSearchLink(intent.query);showGooglePlaces(intent.query,placeVersion);}return;}
  let platformShops=null;
  if(!general&&intent.query){
   showFoodpandaSearchLink([intent.brand,intent.query].filter(Boolean).join(" "));
   try{
    const params=new URLSearchParams({...coords,query:[intent.brand,intent.query].filter(Boolean).join(" ")});
    const response=await fetch("/api/shops/search?"+params,{signal:AbortSignal.timeout(12000)});
    const result=response.ok?await response.json():null;
    if(result?.status==="connected")platformShops=Array.isArray(result.shops)?result.shops:[];
   }catch{/* Keep the platform link and local fallback available. */}
  }
  const data=generalData||(platformShops!==null?{shops:platformShops}:await loadShops(coords));
  if(data.sources?.foodpanda==="unavailable")say("Foodpanda 資料暫時無法取得。");
  lastShops=general?generalShops:platformShops!==null
   ?rankNearby(platformShops,{brand:intent.brand},intent.budget||prefs.budget,prefs.records,{...prefs,contextTerms:[]})
   :rankNearby(data.shops,intent,intent.budget||prefs.budget,prefs.records,{...prefs,contextTerms:[]});
  if(!lastShops.length){
   const query=intent.query||intent.category||intent.brand||"餐廳";
   say("附近尚未找到符合「"+query+"」的營業店家資料。可以到地圖查看其他店家。");
   if(!general){showMapsSearch(query);if(intent.query){showGooglePlaces(intent.query,placeVersion,true);showOsmPlaces(intent.query,placeVersion);}}return;
  }
  say((general?"依距離、評價與已知偏好推薦前三名。":platformShops!==null
   ?"以下為 Foodpanda 關鍵字搜尋結果。":"Foodpanda 搜尋暫時無法使用，以下為店名或類別可能符合的店家。")+"品項、成分與完整價格仍需確認。");
  const recent=prefs.records.find(r=>r.feedback);if(recent?.feedback.detail?.includes("甜"))say("上次回饋提到甜度，本次可優先選無糖或低糖。");
  lastShops.forEach((s,i)=>{
   const el=document.createElement("article");el.className="option";const title=document.createElement("strong");title.textContent=["① ","② ","③ "][i]+s.name;el.append(title);
   const info=document.createElement("p");info.textContent=[s.channel,...(s.cuisines||[]).slice(0,2),s.distanceKm==null?"距離未知":s.distanceKm+" km",s.rating==null?"評分未知":"評分 "+s.rating,s.deliveryFee==null?"外送費未知":"外送費 NT$ "+s.deliveryFee].filter(Boolean).join(" · ");el.append(info);
   if(intent.query&&shopMatchStrength(s,intent.query)<3){
    const note=document.createElement("small");note.textContent="料理類別可能符合，品項供應尚未確認。";el.append(note);
   }
   const links=document.createElement("div");links.className="shop-links";
   externalLink("Google 地圖",mapsSearchUrl(s.name,localArea()),links);
   externalLink("前往 "+s.channel,platformShopLink(s),links);el.append(links);
   if(prefs.hard.length){const warn=document.createElement("p");warn.textContent="成分未驗證，請先確認過敏原與禁忌。";el.append(warn);}
   button("選這家",()=>{if(prefs.hard.length&&!window.confirm("請先確認店家餐點不含你的禁忌與過敏原。已確認？"))return;selected=s;say("選擇了 "+s.name+"，正在載入餐點。");draft();},el);thread.append(el);
  });
  if(!general&&intent.query){showMapsSearch(intent.query);showGooglePlaces(intent.query,placeVersion);showOsmPlaces(intent.query,placeVersion,lastShops);}
  thread.scrollTop=thread.scrollHeight;
 }catch{say("目前無法取得外送店家資料，請稍後重試。");if(!general&&intent.query){showMapsSearch(intent.query);showGooglePlaces(intent.query,placeVersion,true);showOsmPlaces(intent.query,placeVersion);}}
}
async function postOrder(path,body){
 const r=await fetch(path,{method:"POST",signal:AbortSignal.timeout(20000),headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const data=await r.json();if(!r.ok)throw Error(data.error||"訂餐服務暫時無法使用");return data;
}
async function draft(){
 if(!selected)return;
 renderFoodChoices({});
 const shop={...selected};
 const loading=document.createElement("dialog"),message=document.createElement("p");
 message.textContent="正在載入 "+shop.name+" 的餐點…";
 const cancel=document.createElement("button");cancel.type="button";cancel.textContent="取消";
 cancel.onclick=()=>{cancelled=true;loading.close();};loading.append(message,cancel);document.body.append(loading);loading.showModal();
 let cancelled=false,finished=false;
 loading.onclose=()=>{if(!finished)cancelled=true;loading.remove();};
 let capabilities={};
 try{capabilities=await (await fetch("/api/orders/capabilities")).json();}catch{}
 const live=capabilities[shop.channel]===true;
 let options=[],basis="",isTest=false;
 if(coords){
  try{
   const result=await postOrder("/api/menu/search",{...coords,query:shop.name,channel:shop.channel,shopCode:shop.code,popular:false,budget:lastIntent.budget||prefs.budget,hard:prefs.hard,disliked:prefs.disliked,liked:prefs.liked});
   const ranked=verifiedShopChoices(result.items,shop);
   options=ranked.items;
   const requested=result.items.find(i=>i.shopCode===shop.code&&i.channel===shop.channel&&i.name===shop.itemName&&i.available===true);
   if(requested&&Number.isFinite(requested.price)&&requested.price>0){options=[requested,...options.filter(i=>i.name!==requested.name)].slice(0,3);}
   isTest=options.length>0&&options.some(i=>i.dataSource==="test");
   basis=isTest?"測試資料，非即時價格":ranked.basis;
  }catch{}
 }
 const floor=prefs.deliveryFloorAddress===currentAddress?(prefs.deliveryFloor||""):"";
 let reference=false;
 if(!options.length){
  message.textContent="正在查詢公開參考菜單…";
  try{
   const r=await fetch("/api/public-menu",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({shop:shop.name})});
   if(r.ok){const data=await r.json();options=publicReferenceChoices(data.items);reference=options.length>0;basis="公開參考，外送可售未確認";}
  }catch{}
 }
 finished=true;
 if(cancelled||!loading.open)return;
 loading.close();
 const labels=options.map(i=>i.name+" · NT$ "+i.price);
 let modelEstimate=null,publicPrice=null;
 const selectedOption=value=>options.find(i=>i.name+" · NT$ "+i.price===value)||
  (publicPrice?.name===value.trim()?publicPrice:null);
 if(!options.length)say("寶寶，輸入品項後我會搜尋外送平台與公開菜單價格。");
 dialog("選擇餐點 · "+shop.name,[
  ...(options.length?[["item","推薦品項（"+basis+"）","","select",["",...new Set(labels)]]]:
   [["item","想吃的品項",""]]),
  ["quantity","數量 1–20","1","number"],
  ["payment","付款方式","","select",["","現金","信用卡"]],
  ["address","本次外送地址（已帶入定位，可修改）",currentAddress],
  ["floor","樓層／房號（定位無法判斷，可選填）",floor],
  ["rememberFloor","記住此地址的樓層",false,"checkbox"]
 ],v=>{
  const chosen=selectedOption(v.item);
  const item=chosen?.name??v.item.trim();
  const estimate=mealCostBreakdown(item,Number(v.quantity),demoMode&&chosen?{unitLow:1,unitHigh:1,deliveryFee:30}:modelEstimate,chosen?.price);
  const price=(estimate.unitLow+estimate.unitHigh)/2;
  if(!item||/^\d+$/.test(item)||!Number.isFinite(price)||price<=0||!Number.isInteger(+v.quantity)||+v.quantity<1||+v.quantity>20)throw Error("請確認品項名稱、價格及數量 1–20。");
  if(v.rememberFloor){prefs.deliveryFloor=v.floor;prefs.deliveryFloorAddress=v.address;save();}
  const details={...v,item,address:formatDeliveryAddress(v.address,v.floor),...(chosen?.itemId?{itemId:chosen.itemId}:{})};
  if(demoMode&&chosen){return prepareQuote(shop,details,"simulation");}
  if(live&&!reference&&!isTest&&chosen?.dataSource==="real"){prepareQuote(shop,details,"live");return;}
  say("請確認訂餐需求，尚未送單或付款。\n"+shop.name+" · "+item+" × "+v.quantity+
   "\n餐點小計："+costRange(estimate.subtotalLow,estimate.subtotalHigh)+
   "\n預估外送費：NT$ "+estimate.deliveryFee+"\n預估總額："+costRange(estimate.totalLow,estimate.totalHigh)+
   "\n未含平台服務費及折扣，實際金額以結帳為準。\n地址："+details.address+"\n付款方式："+v.payment+
   (isTest?"\n此為測試資料，非平台即時價格與供應狀態。":reference?"\n此為公開參考價，外送供應與價格尚未確認。":"\n尚未送單，請先核對平台資料。")+
   "\n請至平台確認最終費用並完成訂購。");
  demoOrder={shop:shop.name,channel:shop.channel,item,price,deliveryFee:estimate.deliveryFee,quantity:Number(v.quantity),address:details.address,
   payment:v.payment,category:(shop.cuisines||[])[0]||lastIntent.category||"",phase:"draft"};
  say("可以直接說「改兩份」，或按「確認模擬送出」。這是模擬流程，不會真的訂購或扣款。");
  choices([["確認模擬送出",()=>send("確認送出")],["重新選餐",()=>{demoOrder=null;draft();}],
   ...(shop.channel==="Uber Eats"?[["交給 Muse 查詢真實報價",()=>window.dispatchEvent(new CustomEvent("muse-quote-prefill",{detail:{shop:shop.name,item,quantity:Number(v.quantity),address:details.address}}))]]:[])]);
 },(controls,form)=>{
  const output=document.createElement("div");output.className="cost-breakdown";output.setAttribute("role","status");form.append(output);
  const source=document.createElement("a");source.textContent="查看選擇品項的來源";source.target="_blank";source.rel="noopener noreferrer";
  form.append(source);
  const nutrition=document.createElement("div");form.append(nutrition);
  if(!demoMode){
   const links=document.createElement("div");links.className="shop-links";
   externalLink("到 "+shop.channel+" 確認菜單與結帳",platformShopLink(shop),links);
   externalLink("查看店家地圖",mapsSearchUrl(shop.name,localArea()),links);form.append(links);
  }
  const lookup=document.createElement("button"),results=document.createElement("div"),lookupStatus=document.createElement("p");
  lookup.type="button";lookup.textContent="查詢公開價格";lookupStatus.setAttribute("role","status");
  if(!options.length)form.append(lookup,lookupStatus,results);
  let timer,version=0;
  function renderEstimate(){
   const chosen=selectedOption(controls.item.value);
   const item=chosen?.name||controls.item.value.trim();
   nutrition.replaceChildren();appendNutrition(nutrition,item);
   if(chosen?.source)source.href=chosen.source;else source.removeAttribute("href");
   source.hidden=!chosen?.source;
   if(!item){output.textContent="選擇品項後顯示估算金額。";return;}
   const cost=mealCostBreakdown(item,controls.quantity.value,
    demoMode&&chosen?{unitLow:1,unitHigh:1,deliveryFee:30}:modelEstimate,chosen?.price);
   const heading=document.createElement("strong");heading.textContent="費用明細";
   const list=document.createElement("dl");
   const rows=[
    [chosen?.source?"公開參考單價":"單價",costRange(cost.unitLow,cost.unitHigh)],
    ["數量",cost.quantity+" 份"],
    ["餐點小計",costRange(cost.subtotalLow,cost.subtotalHigh)],
    ["預估外送費","NT$ "+cost.deliveryFee],
    ["預估總額",costRange(cost.totalLow,cost.totalHigh)]
   ];
   for(const [label,value] of rows){
    const row=document.createElement("div"),term=document.createElement("dt"),amount=document.createElement("dd");
    term.textContent=label;amount.textContent=value;row.append(term,amount);
    if(label==="預估總額")row.className="cost-total";
    list.append(row);
   }
   const note=document.createElement("small");
   note.textContent="外送費為估算，未含平台服務費及折扣。外送供應與最終金額以平台結帳為準。";
   output.replaceChildren(heading,list,note);
  }
  async function searchPrice(item,current){
   lookup.disabled=true;lookupStatus.textContent="正在搜尋外送平台與公開菜單…";
   try{
    const r=await fetch("/api/public-menu",{method:"POST",headers:{"Content-Type":"application/json"},
     body:JSON.stringify({shop:shop.name,item}),signal:AbortSignal.timeout(95000)});
    if(!r.ok)throw Error();
    const data=await r.json();if(current!==version)return false;
    results.replaceChildren();
    const found=publicReferenceChoices(data.items);
    lookupStatus.textContent=found.length?"找到公開參考價，請選擇符合尺寸的品項。":
     ({not_configured:"尚未設定搜尋服務。",rate_limited:"搜尋額度暫時受限。",access_denied:"搜尋服務無法授權。"}[data.status]||"找不到有來源的價格，將顯示估價。");
    for(const row of found){
     const line=document.createElement("p"),pick=document.createElement("button"),link=document.createElement("a");
     pick.type="button";pick.textContent=row.name+" · NT$ "+row.price;
     link.href=row.source;link.target="_blank";link.rel="noopener noreferrer";link.textContent=" 來源";
     pick.onclick=()=>{publicPrice=row;controls.item.value=row.name;reference=true;results.replaceChildren();
      lookupStatus.textContent="已選公開參考價，外送可售及結帳價格請至平台確認。";renderEstimate();loadEstimate(row.name,current);};
     line.append(pick,link);results.append(line);
    }
    if(!found.length){
     const link=document.createElement("a");link.href="https://www.google.com/search?q="+encodeURIComponent(shop.name+" "+item+" 菜單 價格");
     link.target="_blank";link.rel="noopener noreferrer";link.textContent="自行搜尋公開價格";results.append(link);
    }
    return found.length>0;
   }catch{if(current===version)lookupStatus.textContent="公開價格搜尋暫時無法使用。";return false;}
   finally{lookup.disabled=false;}
  }
  lookup.onclick=()=>{const item=controls.item.value.trim();if(item&&!options.length){
   clearTimeout(timer);publicPrice=null;reference=false;searchPrice(item,++version).then(renderEstimate);
  }};
  async function loadEstimate(item,current){
   try{
    const r=await fetch("/api/estimate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({shop:shop.name,item})});
    const data=await r.json();if(current===version&&r.ok){modelEstimate=data.estimate;renderEstimate();}
   }catch{}
  }
  const update=()=>{
   if(publicPrice&&controls.item.value.trim()!==publicPrice.name){publicPrice=null;reference=false;}
   modelEstimate=null;const current=++version;clearTimeout(timer);results.replaceChildren();lookupStatus.textContent="";renderEstimate();
   const chosen=selectedOption(controls.item.value);
   const item=chosen?.name||controls.item.value.trim();if(!item)return;
   timer=setTimeout(async()=>{
    if(!options.length&&item.length>=2&&await searchPrice(item,current))return;
    if(current!==version)return;
    await loadEstimate(item,current);
   },900);
  };
  controls.item.addEventListener("input",update);
  if(controls.item.tagName==="SELECT")controls.item.addEventListener("change",update);
  controls.quantity.addEventListener("input",renderEstimate);update();
 });
}
function museHandoff(shop){
 let editor;
 const address=currentAddress+(prefs.deliveryFloorAddress===currentAddress&&prefs.deliveryFloor?" "+prefs.deliveryFloor:"");
 const content=buildMuseHandoff({shop,conversation:conversationLog,address,budget:prefs.budget,
  restrictions:[...(prefs.hard||[]),...(prefs.disliked||[])]});
 dialog("確認交接給 Muse",[],async()=>{
  if(!editor.value.trim())throw Error("請填寫交接內容。");
  try{await navigator.clipboard.writeText(editor.value);}catch{
   editor.focus();editor.select();throw Error("無法自動複製，請手動複製下方內容。");
  }
  say("交接內容已複製，尚未送到 Muse，也尚未下單。請貼到 Muse 對話。");
  const a=document.createElement("a");a.href="https://muse.ai/";a.target="_blank";a.rel="noopener noreferrer";
  a.textContent="開啟 Muse 網站";thread.append(a);
 },(controls,form)=>{
  const p=document.createElement("p");p.textContent="確認後複製交接內容。請先檢查地址與對話中的個人資料。";
  editor=document.createElement("textarea");editor.rows=12;editor.value=content;editor.style.width="100%";
  form.append(p,editor);
 });
}
function showPublicReferences(shop){
 const card=document.createElement("article");card.className="option";
 const title=document.createElement("strong");title.textContent="公開菜單參考 · "+shop.name;
 const note=document.createElement("p");note.textContent="公開資訊可協助選餐，外送供應與價格仍需在平台確認。";
 const links=document.createElement("p");
 function addLink(label,url){
  const a=document.createElement("a");a.textContent=label;a.href=url;a.target="_blank";a.rel="noopener noreferrer";links.append(a,document.createTextNode(" · "));
 }
 addLink("外送平台店家",platformShopLink(shop));
 addLink("Google 菜單搜尋","https://www.google.com/search?q="+encodeURIComponent(shop.name+" 菜單 價格"));
 const result=document.createElement("div");
 const b=document.createElement("button");b.type="button";b.textContent="重新查詢公開菜單";
 b.onclick=async()=>{
  b.disabled=true;result.textContent="正在查詢公開菜單…";
  try{
   const r=await fetch("/api/public-menu",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({shop:shop.name})});
   if(!r.ok)throw Error();
   const data=await r.json();result.replaceChildren();
   if(!data.items?.length){
    result.textContent=data.status==="not_configured"?"尚未設定 AI 金鑰，可使用 Google 搜尋。":"目前無法取得有來源的公開價格。";return;
   }
   const stamp=document.createElement("p");stamp.textContent="查詢時間 "+new Date().toLocaleString("zh-TW")+" · 公開參考價";result.append(stamp);
   for(const [index,item] of publicReferenceChoices(data.items).entries()){
    const line=document.createElement("p");line.textContent=["① ","② ","③ "][index]+item.name+" · NT$ "+item.price+"（公開參考，外送可售未確認） · ";
    const source=document.createElement("a");source.textContent="來源";source.href=item.source;source.target="_blank";source.rel="noopener noreferrer";line.append(source);result.append(line);
   }
  }catch{result.textContent="公開菜單查詢失敗，可使用 Google 搜尋。";}
  finally{b.disabled=false;}
 };
 card.append(title,note,links,b,result);thread.append(card);thread.scrollTop=thread.scrollHeight;
 b.click();
}
function publicMenuLookup(shop,controls,form){
 const section=document.createElement("section"),status=document.createElement("p");
 const trigger=document.createElement("button");trigger.type="button";trigger.textContent="AI 查詢公開菜單";
 const google=document.createElement("a");
 google.href="https://www.google.com/search?q="+encodeURIComponent(shop+" 菜單 價格");
 google.target="_blank";google.rel="noopener noreferrer";google.textContent="查看 Google 菜單搜尋";
 section.append(trigger,status,google);form.append(section);
 trigger.onclick=async()=>{
  trigger.disabled=true;status.textContent="正在查詢公開菜單…";
  try{
   const r=await fetch("/api/public-menu",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({shop})});
   if(!r.ok)throw Error(r.status===404?"請重新啟動飯糰助理伺服器，載入新版查詢功能。":"伺服器暫時無法查詢。");
   const data=await r.json();
   section.querySelector("select")?.remove();section.querySelector("a[data-source]")?.remove();
   if(!data.items.length){
    const messages={not_configured:"尚未設定 AI 查詢金鑰。",invalid_key:"AI 金鑰無效，請確認設定。",
     rate_limited:"AI 查詢額度或速率已達限制。",access_denied:"目前帳號無法使用此查詢。",
     model_unavailable:"模型或搜尋功能目前無法使用。",network_error:"無法連線至 AI 服務，請檢查網路。"};
    status.textContent=messages[data.status]||"找不到有來源的分店價格。";return;
   }
   status.textContent="公開菜單參考價，外送價格請以平台為準。";
   const select=document.createElement("select");select.setAttribute("aria-label","套用公開菜單");
   select.add(new Option("選擇要套用的品項",""));
   data.items.forEach((item,i)=>select.add(new Option(item.name+" · NT$ "+item.price,String(i))));
   const link=document.createElement("a");link.dataset.source="true";link.target="_blank";link.rel="noopener noreferrer";link.textContent="查看價格來源";
   select.onchange=()=>{
    if(select.value==="")return;
    const item=data.items[Number(select.value)];
    controls.item.value=item.name;controls.price.value=item.price;link.href=item.source;
   };
   section.append(select,link);
  }catch(e){status.textContent=e.message||"查詢暫時失敗，可使用 Google 搜尋。";}
  finally{trigger.disabled=false;}
 };
}
async function prepareQuote(shop,v,mode){
 try{
  const q=await postOrder("/api/quotes",{channel:shop.channel,shopCode:shop.code,shop:shop.name,
   item:v.item,quantity:Number(v.quantity),payment:v.payment,address:v.address,mode,...(v.itemId?{itemId:v.itemId}:{})});
  presentQuote(q,mode);
 }catch(e){say("無法取得報價："+e.message);}
}
async function track(id){
 try{const r=await fetch("/api/orders/"+encodeURIComponent(id));const o=await r.json();if(!r.ok)throw Error(o.error);
  const saved=prefs.records.find(x=>x.orderId===id);if(saved){saved.status=o.status;save();}
  showOrderProgress(id,o.status,o.mode);
  if(isDeliveredStatus(o.status))offerFeedback(saved);
 }catch(e){say("無法更新狀態："+e.message);}
}
function history(){
 if(!prefs.records.length){say("目前沒有訂單紀錄。");return;}
 say(prefs.records.map(r=>r.shop+" · "+r.item+" · "+r.status+(r.mode==="simulation"?"（模擬）":"")).join("\n"));
 const latest=prefs.records.find(r=>r.orderId);
 const delivered=prefs.records.filter(r=>isDeliveredStatus(r.status));
 choices([...(latest?[["更新最新訂單狀態",()=>track(latest.orderId)]]:[]),
  ...delivered.map((r,i)=>[(r.feedback?"修改回饋":"留下回饋")+" · "+r.shop+" · "+r.item+"（"+(i+1)+"）",()=>feedback(r)])]);
}
const feedbackCards=new WeakMap();
function feedbackCard(record){
 let card=feedbackCards.get(record);
 if(!card||!card.isConnected){
  card=document.createElement("section");card.className="meal-feedback";
  card.setAttribute("aria-label","用餐回饋");
  feedbackCards.set(record,card);thread.append(card);
 }
 return card;
}
function deferFeedback(record){
 const card=feedbackCard(record);
 const text=document.createElement("p");
 text.textContent="寶寶，吃完再評分就好。"+[record.shop,record.item].filter(Boolean).join(" · ");
 const actions=document.createElement("div");actions.className="feedback-actions";
 button("吃完再評分",()=>feedback(record),actions);
 button("先不用",()=>card.remove(),actions);
 card.replaceChildren(text,actions);
}
function feedback(record=prefs.records[0]){
 if(typeof record==="string")record=prefs.records.find(r=>r.orderId===record);
 if(!record){say("目前沒有可回饋的請求。");return;}
 const card=feedbackCard(record),form=document.createElement("form");
 const title=document.createElement("h2");
 const subtitle=document.createElement("p");subtitle.className="feedback-subtitle";
 subtitle.textContent=[record.shop,record.item].filter(Boolean).join(" · ");
 const ratingStep=document.createElement("fieldset"),legend=document.createElement("legend");
 legend.textContent="寶寶，這次食物美味幾顆星？";ratingStep.append(legend);
 const stars=document.createElement("div");stars.className="feedback-stars";ratingStep.append(stars);
 const status=document.createElement("p");status.className="feedback-rating";status.setAttribute("aria-live","polite");
 const descriptions=["很不美味","有待改善","普通","好吃","非常美味"];
 let rating=record.feedback?.rating||0,step=1;
 const labels=[];
 const paint=n=>{
  labels.forEach((label,i)=>label.classList.toggle("lit",i<n));
  status.textContent=n?n+" / 5 · "+descriptions[n-1]:"請選擇 1 至 5 顆星";
 };
 for(let n=1;n<=5;n++){
  const label=document.createElement("label"),radio=document.createElement("input"),star=document.createElement("span");
  label.className="feedback-star";radio.type="radio";radio.name="rating";radio.value=String(n);
  radio.setAttribute("aria-label",n+" 顆星");radio.checked=rating===n;
  star.textContent="★";star.setAttribute("aria-hidden","true");label.append(radio,star);stars.append(label);labels.push(label);
  radio.onchange=()=>{rating=n;paint(n);next.disabled=false;};
  label.onmouseenter=()=>paint(n);label.onmouseleave=()=>paint(rating);
 }
 ratingStep.append(status);
 const detailStep=document.createElement("div");detailStep.className="feedback-detail";detailStep.hidden=true;
 const detailLabel=document.createElement("label"),detail=document.createElement("textarea");
 detailLabel.textContent="寶寶，有什麼需要改善的嗎？";detail.placeholder="例如口味太鹹、份量不足（選填）";
 detail.maxLength=500;detail.rows=4;detail.value=record.feedback?.detail||"";detailLabel.append(detail);detailStep.append(detailLabel);
 const actions=document.createElement("div");actions.className="feedback-actions";
 const next=document.createElement("button");next.type="submit";next.textContent="下一步";next.disabled=!rating;
 const back=document.createElement("button");back.type="button";back.textContent="返回評分";back.hidden=true;
 const cancel=document.createElement("button");cancel.type="button";cancel.textContent="稍後再說";cancel.onclick=()=>deferFeedback(record);
 const showStep=n=>{
  step=n;ratingStep.hidden=n!==1;detailStep.hidden=n!==2;back.hidden=n!==2;
  title.textContent=n===1?"餐點美味評分":"改善建議";next.textContent=n===1?"下一步":"送出回饋";
  if(n===2)detail.focus();else labels[Math.max(0,rating-1)]?.querySelector("input").focus();
 };
 back.onclick=()=>showStep(1);
 actions.append(next,back,cancel);form.append(ratingStep,detailStep,actions);
 card.replaceChildren(title,subtitle,form);title.textContent="餐點美味評分";paint(rating);
 card.scrollIntoView({block:"nearest"});
 form.onsubmit=e=>{
  e.preventDefault();
  if(step===1){if(rating)showStep(2);return;}
  const result=mealFeedback(rating,detail.value),previous=record.feedback?.rating;
  if(record.mode==="simulation")prefs.demoPenalties=updateDemoPenalties(prefs.demoPenalties,record,previous,result.rating);
  prefs.shopPreferences=updateShopPreference(prefs.shopPreferences,record,previous,result.rating);
  Object.assign(record,learnFeedback(record,result));
  if(!previous&&record.item)prefs.learningProfile=recordFeedback(prefs.learningProfile||{},record.item,result);
  if(demoOrder?.feedbackRecord===record)demoOrder.phase="done";
  save();card.remove();feedbackCards.delete(record);say("已記錄你的用餐回饋。");
 };
}
function offerFeedback(record){
 if(!record||record.feedback||record.feedbackOffered)return;
 record.feedbackOffered=true;save();
 deferFeedback(record);
}
function orderSay(text,stage){say(text);}
function handleDemoMessage(text){
 if(!demoOrder)return false;
 if(demoOrder.phase!=="draft")return false;
 const command=demoOrderCommand(text);
 if(!command){
  orderSay("目前是模擬訂餐確認。你可以說「改兩份」、「確認送出」或「取消」。","confirm");
  return true;
 }
 if(command.type==="invalid"){say("請選擇 1 到 20 份。");return true;}
 if(command.type==="cancel"){demoOrder=null;choices([]);say("已取消模擬訂餐，沒有送單。");return true;}
 if(command.type==="quantity"){
  demoOrder.quantity=command.quantity;
  orderSay("已改為 "+command.quantity+" 份。模擬含外送費約 NT$ "+
   (demoOrder.price*command.quantity+(demoOrder.deliveryFee||0))+
   "，假設外送費 NT$ "+(demoOrder.deliveryFee||0)+"，未含其他平台費。請確認是否模擬送出。","updated");
  choices([["確認模擬送出",()=>send("確認送出")],["取消",()=>send("取消")]]);return true;
 }
 if(command.type==="confirm"){
  const order=demoOrder;order.phase="tracking";choices([]);
  orderSay("模擬訂單已確認。這次沒有向外送平台送單或扣款。","tracking");
  showOrderProgress(order,"待執行","simulation");
  const states=["製作中","外送中","已送達"];let index=0;
  clearInterval(demoTimer);
  demoTimer=setInterval(()=>{
   if(demoOrder!==order){clearInterval(demoTimer);return;}
   const status=states[index++];
   showOrderProgress(order,"模擬"+status,"simulation");
   if(status==="已送達"){
    clearInterval(demoTimer);order.phase="feedback";
    const record={shop:order.shop,channel:order.channel,item:order.item,category:order.category,mode:"simulation",status:"模擬已送達"};
    order.feedbackRecord=record;prefs.records.unshift(record);save();offerFeedback(record);
   }
  },4000);
  return true;
 }
 return false;
}
async function send(text){say(text,true);if(handleDemoMessage(text))return;if(isGeneralRecommendation(text))return search("推薦");if(/行事曆|住家/.test(text))return contextSettings();if(/設定/.test(text))return settings();if(/訂單|請求紀錄/.test(text))return history();if(/回饋|評價/.test(text))return feedback();if(/已用餐|已經用餐|吃過|已吃/.test(text)){prefs.closed[mealKey()]=true;delete prefs.pending;save();choices([]);say("已記錄這餐用過餐，這餐不再提醒。");return;}
 if(/不要了|拒絕/.test(text)){say("好的，先不找餐。未確認用餐前仍會依設定提醒。");return;}
 if(/確認|下單/.test(text)&&selected)return draft();
 if(isSocialGreeting(text)){say(mealGreeting(new Date()));return;}
 if(/^[123一二三]$/.test(text.trim())&&lastShops.length){const i={"1":0,"2":1,"3":2,"一":0,"二":1,"三":2}[text.trim()];if(lastShops[i]){if(prefs.hard.length&&!window.confirm("請先確認品項不含你的禁忌與過敏原。已確認？"))return;selected=lastShops[i];return draft();}}
 try{
  const response=await fetch("/api/chat",{method:"POST",signal:AbortSignal.timeout(20000),headers:{"Content-Type":"application/json"},
   body:JSON.stringify({text,history:aiHistory.slice(-6)})});
  const result=await response.json();
  if(result.status==="gemini"){
   aiStatus.textContent="Gemini 已連線";
   aiHistory.push({role:"user",text},{role:"assistant",text:result.reply});
   if(aiHistory.length>12)aiHistory.splice(0,aiHistory.length-12);
   if(result.kind!=="food"){say(result.reply);return;}
   return await search(result.query?text:"推薦",result.query||"");
  }
  aiStatus.textContent=result.status==="not_configured"?"Gemini 尚未設定金鑰，使用本機規則":"Gemini 暫時無法使用，使用本機規則";
 }catch{aiStatus.textContent="Gemini 連線失敗，使用本機規則";}
 await search(isGeneralRecommendation(text)?"推薦":text);
}
document.querySelector("#compose").onsubmit=e=>{e.preventDefault();const t=input.value.trim();if(t){input.value="";send(t);}};
document.querySelector("#voice").onclick=()=>{const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R){say("此瀏覽器不支援語音輸入，請使用文字。");return;}const r=new R();r.lang="zh-TW";r.onresult=e=>{input.value=e.results[0][0].transcript;input.focus();};r.onerror=()=>say("語音輸入無法使用，請改用文字。");r.start();};
function mealKey(){return mealWindow(new Date(),prefs.times)?.key||new Date().toDateString()+":outside";}
function contextSettings(){
 choices([
  ["匯入手機行事曆",importCalendar],
  ["將目前位置設為家",()=>{if(!coords){say("請先完成定位。");return;}if(!window.confirm("將目前座標儲存在此瀏覽器作為住家位置？"))return;prefs.home={...coords};save();say("已設定住家位置。");}],
  ["刪除行事曆與住家位置",()=>{delete prefs.home;prefs.events=[];prefs.seen={};save();say("已刪除本機行事曆與住家位置。");}]
 ]);
 say("可匯入 .ics 行事曆，或設定目前位置為家。行事曆資料僅在此瀏覽器處理。");
}
function importCalendar(){
 const picker=document.createElement("input");picker.type="file";picker.accept=".ics,text/calendar";
 picker.onchange=async()=>{try{const file=picker.files[0];if(!file)return;if(file.size>5000000)throw Error();const events=parseCalendar(await file.text(),classifyEvent);prefs.events=events;save();say("已匯入 "+events.length+" 筆社交或忙碌行程。重複行程與全日事件暫不支援。");}catch{say("無法讀取行事曆，請選擇有效的 .ics 檔。");}};
 picker.click();
}
function check(){
 updateContext();
 const now=new Date();
 if(!prefs.active||demoMode)return;
 const state={times:prefs.times,closed:prefs.closed,active:prefs.active,
  quietStart:prefs.quietStart,quietEnd:prefs.quietEnd,events:prefs.events,seen:prefs.seen,
  home:distanceMeters(coords,prefs.home)<200,rain:weather.includes("雨"),
  snoozeUntil:prefs.snoozeUntil||{},lastRemindedAt:prefs.lastRemindedAt||{},reminderCounts:prefs.reminderCounts||{}};
 const decision=evaluateAlarm(state,now);
 if(!decision)return;
 if(decision.type==="social"||decision.type==="busy"){
  prefs.seen[decision.key]=true;save();say(decision.message);
  choices([["幫我推薦",()=>send("推薦")],["謝謝關心",()=>choices([])]]);return true;
 }
 prefs.pending={key:decision.key,index:decision.index};
 prefs.lastRemindedAt={...(prefs.lastRemindedAt||{}),[decision.key]:now.toISOString()};
 prefs.reminderCounts={...(prefs.reminderCounts||{}),[decision.key]:(prefs.reminderCounts?.[decision.key]||0)+1};
 save();
 const suggestion=liveFoodSuggestions(liveShops,liveMenu,{...prefs,contextTerms:mealRecommendationContext(now,prefs.times,weather.includes("雨")).terms})[0];
 say(mealPrompt(decision.index,{suggestion,rainAtHome:decision.context==="下雨且在家"}));
 choices([["要",()=>send("推薦")],["我已經用餐過",()=>{prefs.closed[decision.key]=true;delete prefs.pending;save();choices([]);say("已記錄這餐用過餐，這餐不再提醒。");}],
  ["稍後再問",()=>{prefs.snoozeUntil={...(prefs.snoozeUntil||{}),[decision.key]:new Date(Date.now()+1800000).toISOString()};save();say("好的，30 分鐘後再提醒。");choices([]);} ],["行事曆／住家",contextSettings]]);
 return true;
}
const greetingNow=new Date();
const greetingTime=String(greetingNow.getHours()).padStart(2,"0")+":"+String(greetingNow.getMinutes()).padStart(2,"0");
const initialReminder=new URLSearchParams(location.search).has("quote")?false:check();
if(!initialReminder&&!conversationLog.length&&!new URLSearchParams(location.search).has("quote"))say(mealGreeting(greetingNow));

const greetingActions={
 recommend:()=>send("推薦"),
 decline:()=>{say("好的寶寶，先休息一下，有想吃的再跟我說喔。");choices([["推薦前三名",()=>send("推薦")],["飲食設定",settings],["行事曆／住家",contextSettings],["訂餐請求",history]]);}
};
if(initialReminder){}
else if(prefs.active&&!prefs.closed[mealWindow(greetingNow,prefs.times)?.key]){
 choices(greetingChoices().map(({label,action})=>[label,greetingActions[action]]));
}else{
 choices([["推薦前三名",()=>send("推薦")],["飲食設定",settings],["行事曆／住家",contextSettings],["訂餐請求",history]]);
}
if(!prefs.setupComplete&&!new URLSearchParams(location.search).has("quote")){settings();}
if(new URLSearchParams(location.search).has("quote")){openQuoteReview();}else{
 locate();check();
 setInterval(check,15000);
 setInterval(refreshWeather,1800000);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)check();});
 if(!demoMode)museChat.resume();
 window.addEventListener("focus",check);
}

async function refreshWeather(location=coords,attempt=locationAttempt){
 if(demoMode||!location)return;
 let result="";
 try{
  const q=new URLSearchParams({lat:location.lat,lon:location.lon});
  const r=await fetch("/api/weather?"+q,{signal:AbortSignal.timeout(14000)});
  const data=r.ok?await r.json():null;
  if(data?.status==="ok")result=data.observation.weather+" "+data.observation.temperature+"°C（中央氣象署）";
 }catch{}
 if(!result)try{
  const q=new URLSearchParams({latitude:location.lat,longitude:location.lon,current:"temperature_2m,weather_code"});
  const r=await fetch("https://api.open-meteo.com/v1/forecast?"+q,{signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error();const d=(await r.json()).current;
  result=describeWeather(d)+"（Open-Meteo）";
 }catch{result="天氣暫時無法取得";}
 if(attempt===locationAttempt){weather=result;updateContext();}
}

async function loadShops(location){
 const key=location.lat+","+location.lon;
 if(shopCache?.key===key&&Date.now()-shopCache.at<60000){if(!liveShops.length)refreshLiveSuggestions(location,shopCache.data);return shopCache.data;}
 const r=await fetch("/api/shops?"+new URLSearchParams(location),{signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error("店家來源無法使用");
 const data=await r.json();
 shopCache={key,at:Date.now(),data};
 const label=x=>x==="test"?"測試資料":x==="connected"?"已連線":x==="not_configured"?"未設定":"暫不可用";
 providerStatus="Foodpanda "+label(data.sources?.foodpanda)+" / Uber Eats "+(await museChat.enabled()?"Muse 已設定（待搜尋）":label(data.sources?.uberEats));
 if(coords&&coords.lat===location.lat&&coords.lon===location.lon){updateContext();refreshLiveSuggestions(location,data);}return data;
}

async function refreshLiveSuggestions(location,data){
 const request=++liveSuggestionRequest;
 liveShops=Array.isArray(data.shops)?data.shops:[];liveMenu=[];
 renderFoodChoices(foodFilter);
 try{
  const r=await fetch("/api/menu/search",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({...location,query:"",popular:false,budget:prefs.budget,hard:prefs.hard,disliked:prefs.disliked}),
   signal:AbortSignal.timeout(15000)});
  if(!r.ok)return;
  const result=await r.json();
  if(request!==liveSuggestionRequest||!coords||coords.lat!==location.lat||coords.lon!==location.lon)return;
  if(result.status==="connected"&&Array.isArray(result.items)){liveMenu=result.items;renderFoodChoices(foodFilter);}
 }catch{/* Shop cuisines remain available when the menu gateway is offline. */}
}

function watchOrder(id,initial){
 if(watching.has(id))return;
 showOrderProgress(id,initial,"simulation"===prefs.records.find(r=>r.orderId===id)?.mode?"simulation":"live");
 if(isDeliveredStatus(initial)){offerFeedback(prefs.records.find(r=>r.orderId===id));return;}watching.add(id);
 let last=initial;
 const timer=setInterval(async()=>{
  try{
   const r=await fetch("/api/orders/"+encodeURIComponent(id));if(!r.ok){clearInterval(timer);watching.delete(id);return;}
   const o=await r.json();
   if(o.status!==last){last=o.status;const saved=prefs.records.find(x=>x.orderId===id);if(saved){saved.status=o.status;save();}
    showOrderProgress(id,o.status,o.mode);}
   if(/送達|完成|取消|失敗|delivered|cancelled|failed/i.test(o.status)){
    clearInterval(timer);watching.delete(id);
    if(isDeliveredStatus(o.status))offerFeedback(prefs.records.find(r=>r.orderId===id));
   }
  }catch{/* 下一次輪詢再嘗試 */}
 },5000);
}



async function searchMenu(query,popular,text){
 try{
  const useAgent=!popular&&Boolean(text);
  const r=await fetch(useAgent?"/api/agent/plan":"/api/menu/search",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({...coords,query,popular,text,budget:lastIntent.budget||prefs.budget,hard:prefs.hard,disliked:prefs.disliked,liked:prefs.liked})});
  if(!r.ok)throw Error();
  const response=await r.json();
  const data=useAgent?{status:response.sourceStatus,items:response.candidates||[]}:response;
  if(data.status!=="connected")return "fallback";
  if(data.items.some(i=>i.dataSource==="test"))say("目前顯示測試菜單，價格與供應並非即時資料；只能進行模擬訂購。");
  if(!data.items.length){say(popular?"平台尚無可驗證的熱門排行資料。":"沒有符合關鍵字及限制的品項。");return "fallback";}
  data.items.sort((a,b)=>compareShopPreference({name:a.shop,channel:a.channel,distanceKm:a.distanceKm},
   {name:b.shop,channel:b.channel,distanceKm:b.distanceKm},prefs.shopPreferences)||
   feedbackPenalty(prefs.demoPenalties,[a.shop,a.name,...(a.tags||[])])-feedbackPenalty(prefs.demoPenalties,[b.shop,b.name,...(b.tags||[])])+
   ((prefs.learningProfile?.weights?.[b.name]||0)-(prefs.learningProfile?.weights?.[a.name]||0)));
  const shown=popular?data.items:distinctShops(data.items,i=>i.shop);
  renderMenuChoices(shown);
  say(demoMode?"以下是展示用餐點，依距離與飲食偏好排序，並非真實熱門排行。":popular?"依有來源的統計資料列出品項；測試資料不代表真實銷量。":"找到以下品項，參考距離與飲食偏好。");
  lastShops=shown.map(i=>({name:i.shop,code:i.shopCode,channel:i.channel,itemName:i.name}));
  shown.forEach((i,index)=>{
   const card=document.createElement("article");card.className="option";
   const name=document.createElement("strong");name.textContent=(index+1)+". "+i.name;card.append(name);
   const detail=document.createElement("p");detail.textContent=[i.shop,i.channel,i.dataSourceLabel||"來源未標示","NT$ "+i.price,
    i.distanceKm==null?"距離未知":i.distanceKm+" km",popular&&i.orderCount!=null?i.period+" · "+i.orderCount+" 筆":""].filter(Boolean).join(" · ");card.append(detail);
   appendNutrition(card,i.name);
   if(!i.allergens){const note=document.createElement("p");note.textContent="過敏原資料未知，訂購前請確認。";card.append(note);}
   button("選這個品項",()=>{if(prefs.hard.length&&!window.confirm("請先確認品項不含你的禁忌與過敏原。已確認？"))return;selected={name:i.shop,code:i.shopCode,channel:i.channel,itemName:i.name};draft();},card);thread.append(card);
  });
  thread.scrollTop=thread.scrollHeight;return "shown";
 }catch{say("菜單服務暫時無法使用，先查附近店家。");return "fallback";}
}



function renderFoodChoices(intent={}){
 foodFilter=intent;
 const root=document.querySelector("#food-options");root.replaceChildren();
 const hint=document.querySelector("#food-hint");
 const contextTerms=mealRecommendationContext(new Date(),prefs.times,weather.includes("雨")).terms;
 const matching=rankNearby(liveShops,intent,intent.budget||prefs.budget,prefs.records,
  {...prefs,contextTerms:intent.query||intent.category||intent.brand?[]:contextTerms});
 hint.textContent=!coords?"請先允許定位或輸入地址。":matching.length?
  "依附近營業店家資料推薦，最多顯示三間。餐點供應請進店家確認。":"目前沒有符合條件的店家，可重新推薦或輸入需求。";
 button("推薦附近三間店",()=>send("推薦"),root);
 for(const shop of matching){
  button(shop.name+" · "+(shop.distanceKm==null?"距離未知":shop.distanceKm+" km"),()=>{
   if(prefs.hard.length&&!window.confirm("請先確認店家餐點不含你的禁忌與過敏原。已確認？"))return;
   selected=shop;renderFoodChoices({});say("選擇了 "+shop.name+"，正在載入餐點。");draft();
  },root);
 }
}
document.querySelector("#food-picker summary").textContent="附近店家推薦";
renderFoodChoices();

function renderMenuChoices(items){
 const root=document.querySelector("#food-options");root.replaceChildren();
 document.querySelector("#food-hint").textContent="符合目前需求的店家，最多顯示三間。";
 button("推薦附近三間店",()=>send("推薦"),root);
 distinctShops(items,i=>i.shop).forEach(i=>{
  const b=document.createElement("button");b.type="button";b.textContent=i.name+" · "+i.shop+" · "+i.channel;
  b.onclick=()=>{
   if(prefs.hard.length&&!window.confirm("請先確認品項不含你的禁忌與過敏原。已確認？"))return;
   selected={name:i.shop,code:i.shopCode,channel:i.channel,itemName:i.name,itemPrice:i.price};renderFoodChoices({});draft();
  };root.append(b);
 });
}






function presentQuote(q,mode){
  say((mode==="simulation"?"模擬報價":"正式報價")+"：\n"+q.shop+" · "+q.item+" × "+q.quantity+
   "\n總額 NT$ "+q.total+" · "+q.payment+"\n地址："+q.address);
  if(q.priceBreakdown){
   const b=q.priceBreakdown, money=v=>v==null?"平台未提供":"NT$ "+v;
   say("金額明細：商品小計 "+money(b.subtotal)+"；外送費 "+money(b.deliveryFee)+"；服務費 "+money(b.serviceFee)+"；折扣 "+money(b.discount));
  }
  let submitting=false;
  choices([["確認"+(mode==="simulation"?"模擬":"正式")+"訂購",async()=>{
   if(!window.confirm("確認以上品項、總額、地址與付款方式？"+(mode==="simulation"?" 此為測試，不會扣款。":" 將送出正式訂單。")))return;
   if(submitting)return;submitting=true;choices([]);say(orderProgressMessage(mode));
   try{
    const order=await postOrder("/api/orders",{quoteId:q.id,confirmed:true});
    if(!prefs.records.some(r=>r.orderId===order.id))prefs.records.unshift({...order,orderId:order.id});save();
    say((mode==="simulation"?"模擬訂單已建立。":"平台已確認訂單。")+"目前狀態："+order.status);
    choices(demoMode?[["更新訂單狀態",()=>track(order.id)]]:[["更新訂單狀態",()=>track(order.id)],["留下回饋",feedback]]); watchOrder(order.id,order.status);
   }catch(e){say("送單結果待確認："+e.message+"。請勿重複下單，先核對平台紀錄。");}
  }],["取消",()=>{choices([]);say("已取消，未送單。");}]]);

}

async function openQuoteReview(){
 const id=new URLSearchParams(location.search).get("quote");
 try{const r=await fetch("/api/quotes/"+encodeURIComponent(id));const q=await r.json();
  if(!r.ok||q.submitted||q.mode!=="live")throw Error("報價已失效或已送出");
  presentQuote(q,q.mode);
 }catch(e){say(e.message||"無法取得報價");}
}
