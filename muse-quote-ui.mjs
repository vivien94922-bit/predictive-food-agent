const dialog=document.querySelector("#muse-quote-dialog");
const form=document.querySelector("#muse-quote-form");
const idField=document.querySelector("#muse-quote-id");
const statusEl=document.querySelector("#muse-quote-status");
const output=document.querySelector("#muse-quote-output");
const createButton=document.querySelector("#muse-quote-create");
const refresh=document.querySelector("#muse-quote-refresh");
const copy=document.querySelector("#muse-quote-copy");
const uuid=v=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const labels={pending:"等待 Muse 領取",claimed:"Muse 已領取，等待查價",completed:"報價結果已回寫",failed:"無法取得實際報價",expired:"查價任務已逾時"};
const storageKey="pfa-muse-quote-id";
let busy=false, uncertain=false, lastStatus=null;
try{idField.value=localStorage.getItem(storageKey)||"";uncertain=uuid(idField.value);}catch{}
function remember(id){idField.value=id;try{localStorage.setItem(storageKey,id);}catch{}}
function lock(value){busy=value;createButton.disabled=value||uncertain||["pending","claimed"].includes(lastStatus);refresh.disabled=value;copy.disabled=value;}
async function api(path="",body){
 const r=await fetch("/api/muse-quotes"+path,{
    method:body?"POST":"GET",headers:{"Content-Type":"application/json","X-Muse-Quote":"1"},
    ...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",signal:AbortSignal.timeout(135000)
 });
 let data;try{data=await r.json();}catch{throw Error("服務回應格式錯誤");}
 if(!r.ok)throw Object.assign(new Error(data.error||"查價服務暫時無法使用"),{status:r.status});
 return data;
}
function show(row){
 remember(row.requestId);lastStatus=row.status;uncertain=false;
 statusEl.textContent=labels[row.status]||row.status;
 const p=row.payload;
 const lines=[p.shop+" · "+p.item+" × "+p.quantity,"任務建立："+new Date(row.createdAt).toLocaleString("zh-TW"),
  "查價期限："+new Date(row.expiresAt).toLocaleString("zh-TW")];
 if(row.result?.outcome==="quoted"){
  const r=row.result, money=v=>v===null?"平台未提供":"NT$ "+v;
  lines.push("品項小計："+money(r.subtotal),"外送費："+money(r.deliveryFee),
   "服務費："+money(r.serviceFee),"其他費用："+money(r.otherFees),"折扣："+money(r.discount),
   "平台顯示總額："+money(r.total),"查價時間："+new Date(r.observedAt).toLocaleString("zh-TW"),
   "資料來源：Uber Eats "+(r.source==="cart"?"購物車":"結帳預覽"),"這是查價快照，不是訂單；未下單、未付款。");
 } else if(row.result?.outcome==="unavailable")lines.push("原因："+row.result.reason);
 else if(row.status==="pending")lines.push("請複製查價指令，貼到 Muse 聊天室，再回這裡查詢狀態。");
 output.textContent=lines.join("\n");lock(false);
}
async function check(){
 const id=idField.value.trim();if(!uuid(id)){statusEl.textContent="請輸入有效的任務編號。";return;}
 if(busy)return;lock(true);statusEl.textContent="正在查詢雲端任務…";
 try{show((await api("/"+encodeURIComponent(id))).request);}
 catch(e){statusEl.textContent=e.message;if(e.status===404){lastStatus=null;uncertain=false;}else{uncertain=true;}}
 finally{lock(false);}
}
function open(detail){
 if(detail)for(const k of ["shop","item","quantity","address"])if(detail[k]!=null)form.elements[k].value=detail[k];
 if(!dialog.open)dialog.showModal();
 if(!busy&&uuid(idField.value))void check();
 else lock(busy);
}
document.querySelector("#muse-quote-open").onclick=()=>open();
document.querySelector("#muse-quote-close").onclick=()=>dialog.close();
window.addEventListener("muse-quote-prefill",e=>open(e.detail));
refresh.onclick=check;
form.onsubmit=async e=>{
 e.preventDefault();if(busy||createButton.disabled)return;
 const values=Object.fromEntries(new FormData(form).entries());
 if(!form.elements.consent.checked)return;
 const id=crypto.randomUUID();remember(id);uncertain=true;lastStatus=null;lock(true);
 output.textContent="";statusEl.textContent="正在建立報價任務…";
 try{show((await api("",{requestId:id,shop:values.shop,item:values.item,quantity:Number(values.quantity),address:values.address,consent:true})).request);}
 catch(e){statusEl.textContent=e.message+"；請先查詢此任務編號。";}
 finally{lock(false);}
};
copy.onclick=async()=>{
 const id=idField.value.trim();if(!uuid(id)){statusEl.textContent="請先建立或輸入任務編號。";return;}
 const prompt="請透過現有 Predictive Food Muse Bridge Connector，使用已登記的 quote-requests API，僅處理 requestId "+id+" 的 quote_only 任務。請先查詢並領取，核對實際 Uber Eats 店家、餐點、數量、地址及可觀察的購物車／結帳總額，按既定 JSON 契約回寫；不要變更購物車、下單或付款。若無法唯讀取得價格，回寫 outcome=unavailable 及原因，不猜測金額。完成後回報 HTTP 狀態。";
 try{await navigator.clipboard.writeText(prompt);statusEl.textContent="指令已複製，請貼到 Muse 聊天室。";}
 catch{output.textContent=prompt;statusEl.textContent="請手動複製下方指令。";}
};
lock(false);
