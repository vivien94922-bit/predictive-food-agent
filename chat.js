import {parseRequest, rankShops} from "./request.mjs";
const messages=document.querySelector("#messages"), input=document.querySelector("#message");
let coords=null,shops=[],busy=false;
function add(text,user=false){const el=document.createElement("article");el.className="bubble"+(user?" user":"");el.textContent=text;messages.append(el);messages.scrollTop=messages.scrollHeight;}
document.querySelector("#locate").onclick=async()=>{
  if(!navigator.geolocation){add("此瀏覽器無法定位。");return;}
  navigator.geolocation.getCurrentPosition(p=>{coords={lat:p.coords.latitude,lon:p.coords.longitude};add("已取得位置。請告訴我想吃什麼。");},()=>add("無法取得位置，請檢查瀏覽器定位權限。"),{timeout:12000});
};
document.querySelectorAll("[data-prompt]").forEach(b=>b.onclick=()=>{input.value=b.dataset.prompt;input.focus();});
function card(s){const el=document.createElement("article");el.className="shop";const title=document.createElement("strong");title.textContent=s.name;el.append(title);const info=document.createElement("small");info.textContent=[s.cuisines?.join("・"),s.distanceKm==null?"距離未知":s.distanceKm+" km",s.deliveryFee==null?"外送費未知":"外送費 NT$"+s.deliveryFee].filter(Boolean).join(" ｜ ");el.append(info);const a=document.createElement("a");a.href=s.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent="前往 Foodpanda 查看菜單與確認訂餐 ↗";el.append(a);messages.append(el);messages.scrollTop=messages.scrollHeight;}
document.querySelector("#composer").onsubmit=async e=>{
  e.preventDefault();const text=input.value.trim();if(!text||busy)return;busy=true;input.value="";add(text,true);
  try{
    if(/確認|下單|付款/.test(text)&&shops.length){add("請開啟店家卡片的官方連結，在平台選擇品項並確認付款。此代理無法直接送出訂單。");return;}
    if(!coords){add("找附近店家需要你的定位。請按「使用目前位置」後再送出需求。");return;}
    let req=parseRequest(text);
    try{const r=await fetch("/api/interpret",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text,local:document.querySelector("#model").value==="local"})});if(r.ok)req=await r.json();}catch{}
    const res=await fetch("/api/shops?"+new URLSearchParams(coords));if(!res.ok)throw Error();
    const data=await res.json();shops=rankShops(data.shops,req.query);
    if(!shops.length){add("目前找不到符合關鍵字的營業店家，請換個品類或店名。");return;}
    add("附近符合需求的店家如下。"+(req.budget?" 預算 NT$"+req.budget+"，請在平台確認品項與完整費用。":""));shops.forEach(card);
  }catch{add("目前無法取得 Foodpanda 即時店家資料，請稍後重試。");}finally{busy=false;}
};
