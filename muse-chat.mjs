// Chat-only asynchronous tasks; no submit-order API, no payment action.
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const BASE={search:"/api/muse-search",quote:"/api/muse-quotes",cart:"/api/muse-cart-preview"};
export async function museChatRequest(kind,path="",body,fetcher=fetch) {
 if(!BASE[kind])throw Error("不支援的任務類別");
 const r=await fetcher(BASE[kind]+path,{method:body?"POST":"GET",headers:{"Content-Type":"application/json","X-Muse-Quote":"1"},
 ...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",signal:AbortSignal.timeout(135000)});
 let d;try{d=await r.json();}catch{throw Error("網站 API 回傳格式錯誤");}
 if(!r.ok)throw Object.assign(Error(d.error||"任務服務暫時無法使用"),{status:r.status});
 return d;
}
export function createMuseChatFlow({say,button,thread,api=museChatRequest,delay=ms=>new Promise(r=>setTimeout(r,ms))}) {
 let active=false,sequence=0,unresolved=false;
 const storage="pfa-muse-chat-task";
 const save=(task)=>{try{if(task)sessionStorage.setItem(storage,JSON.stringify(task));else sessionStorage.removeItem(storage);}catch{}};
 const money=n=>n==null?"平台未提供":"NT$ "+n;
 function statusBubble(text){const b=document.createElement("div");b.className="option";b.setAttribute("role","status");b.textContent=text;thread.append(b);thread.scrollTop=thread.scrollHeight;return b;}
 function cards(row) {
  say("找到以下 Uber Eats 即時菜單資料（非完整訂單總額）。外送費、服務費和是否符合預算仍應確認；過敏原請與店家核對。");
  for(const i of row.result.items){
   const card=document.createElement("article");card.className="option";
   const title=document.createElement("strong");title.textContent=i.shop+" · "+i.item;
   const p=document.createElement("p");p.textContent="餐點 "+money(i.price)+" · 外送費 "+money(i.deliveryFee)+(i.note?" · "+i.note:"");
   card.append(title,p);
   button("選這份，確認購物車金額",()=>{
     const v=window.prompt("要幾份？（1–20）","1");if(v===null)return;
     const quantity=Number(v);
     if(!Number.isInteger(quantity)||quantity<1||quantity>20){say("請輸入 1–20 的整數數量。");return;}
     if(!window.confirm("允許本次 Muse 在你的 Uber Eats 帳號，僅加入以下指定餐點？\n"+
        i.shop+" · "+i.item+" × "+quantity+"\n配送地址："+row.payload.address+
        "\n不同店家或不相符的現有購物車不得清除或替換；若遇到促銷數量、必要選項或價格不符須停止確認。Muse 仍需你即時核准，不會下單或付款。"))return;
     void start("cart",{shop:i.shop,item:i.item,quantity,address:row.payload.address,cartConsent:true});
   },card);
   thread.append(card);
  }
  thread.scrollTop=thread.scrollHeight;
 }
 function finish(kind,row){
  if(row.status==="failed"){say("Muse 暫時無法完成"+(kind==="search"?"餐點搜尋":"查價")+"："+(row.result?.reason||"沒有可驗證的結果")+"。沒有送出訂單。");
    if(kind==="cart"&&row.result?.cartState!=="not_modified")say("購物車可能已有變更。請到 Uber Eats 確認，不要重複加入。");
    return;}
  if(row.status==="expired"){say("這次任務已逾時，沒有送出訂單。"+
    (kind==="cart"?"購物車狀態可能不明，請先到 Uber Eats 核對，不要重複加入。":"可以重新提出查詢。"));return;}
  if(kind==="search"&&row.result?.outcome==="found"&&Array.isArray(row.result.items)){cards(row);return;}
  if(["quote","cart"].includes(kind)&&row.result?.outcome==="quoted"){
   const r=row.result;
   say("Muse 已查到實際金額：\n"+r.shop+" · "+r.item+" × "+r.quantity+
       "\n商品小計："+money(r.subtotal)+"\n外送費："+money(r.deliveryFee)+"\n服務費："+money(r.serviceFee)+
       "\n其他費用："+money(r.otherFees)+"\n折扣："+money(r.discount)+"\n平台顯示總額："+money(r.total)+
       "\n查價時間："+new Date(r.observedAt).toLocaleString("zh-TW")+"\n這是平台價格快照，尚未下單或付款。");
   if(kind==="cart")say("購物車狀態："+(r.cartState==="added_exact"?"已加入指定品項":"既有指定餐點已核對")+"。請確認總額，這不是正式訂單。");
   say("正式下單功能尚未啟用，請勿將這筆報價視為訂單。");return;
  }
  say("沒有可使用的任務結果，未建立訂單。");
 }
 async function run(kind,id,body,started=Date.now()){
  if(active){say("目前已有 Muse 任務處理中，請先等候。");return;}
  active=true;unresolved=true;const seq=++sequence;
  save({kind,id,started});
  const box=statusBubble("正在建立 Muse "+(kind==="search"?"餐點搜尋":kind==="cart"?"購物車預覽":"完整查價")+"任務…");
  if(kind==="cart"){
   const prompt="請用現有 Connector 處理 cart_preview 任務 "+id+"。先 GET 核對任務與本次明確同意範圍，確認未過期。請在實際變更購物車之前向我顯示指定店家、餐點、數量及配送地址並取得本人即時核准，然後才 claim。僅允許加入指定餐點至空的購物車，或唯讀使用完全相符的既有購物車；不得清除、替換、重複加入或選擇不同餐點。促銷數量、必要選項或地址不符請停止。讀取真實 cart/checkout 金額後回寫 cartState；不下單、不付款。";
   const code=document.createElement("p");code.textContent="購物車任務編號："+id;
   const actions=document.createElement("div");actions.className="actions";
   button("複製本次購物車核准指令",async()=>{try{await navigator.clipboard.writeText(prompt);say("已複製本次核准指令，請貼到 Muse 聊天室，並親自檢查授權。");}catch{say(prompt);}},actions);
   box.after(code,actions);
  }
  try{
   let row;
   if(body){
    try{row=(await api(kind,"",{requestId:id,...body,consent:true})).request;}
    catch(e){box.textContent="建立結果待確認，將查詢同一任務編號："+id;}
   }
   while(seq===sequence&&Date.now()-started<17*60000){
    if(row){
     box.textContent=({pending:kind==="cart"?"待本人即時核准 Muse 購物車操作…":"等待 Muse 排程領取…",claimed:"Muse 已領取，正在查詢真實資料…",completed:"Muse 已回寫結果",failed:"Muse 無法取得結果",expired:"任務已過期"})[row.status]||"等待結果";
     if(["completed","failed","expired"].includes(row.status)){save(null);unresolved=false;finish(kind,row);return;}
    }
    await delay(10000);
    if(seq!==sequence)break;
    try{row=(await api(kind,"/"+encodeURIComponent(id))).request;}
    catch(e){
     if(e.status===404){
      box.textContent="目前查無此任務，未自動重複建立。可以重新提出需求。";save(null);unresolved=false;return;
     }
     box.textContent="雲端暫時無法查詢，稍後會確認同一任務…";row=null;
    }
   }
   box.textContent="網站已停止等待；任務可能仍在處理。請勿重複送出，保留任務編號："+id;
   button("重新查詢此任務",()=>{if(!active)void run(kind,id,null,Date.now());},box);
  }finally{if(seq===sequence)active=false;}
 }
 async function start(kind,body){if(unresolved){say("請先確認上一筆 Muse 任務，不要重複建立。");return;}return run(kind,crypto.randomUUID(),body);}
 return {enabled:async()=>{try{return (await api("search","/config")).enabled===true;}catch{return false;}},
  startSearch:body=>start("search",body),
  resume:()=>{try{
    const task=JSON.parse(sessionStorage.getItem(storage)||"null");
    if(task&&BASE[task.kind]&&uuid(task.id)&&Number.isFinite(task.started)){
      // On page reload, query the same ID; do not create another task.
      void run(task.kind,task.id,null,Date.now());
    }
  }catch{}}};
}
