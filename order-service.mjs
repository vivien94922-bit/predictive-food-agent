import {randomUUID} from "node:crypto";
const simulationChain=["待執行","模擬商家接單","模擬外送中","模擬已送達"];
export function createOrderService({config=process.env,request=fetch,clock=Date.now}={}){
 const quotes=new Map(),orders=new Map();
 const enabled=channel=>Boolean(config.ORDER_GATEWAY_URL&&String(config.ORDER_GATEWAY_CHANNELS||"").split(",").map(x=>x.trim()).includes(channel));
 async function gateway(path,body){
  const base=new URL(config.ORDER_GATEWAY_URL);
  if(base.protocol!=="https:")throw Error("正式閘道需使用 HTTPS");
  const headers={"Content-Type":"application/json"};
  if(config.ORDER_GATEWAY_TOKEN)headers.Authorization="Bearer "+config.ORDER_GATEWAY_TOKEN;
  const r=await request(base.href.replace(/\/$/,"")+path,{method:body?"POST":"GET",headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error("授權閘道暫時無法使用");
  return r.json();
 }
 async function quote(input){
  const {channel,shopCode,shop,item,quantity,address,payment,mode}=input;
  if(!["foodpanda","Uber Eats"].includes(channel)||![shopCode,shop,item,address,payment].every(x=>typeof x==="string"&&x.trim())||!Number.isInteger(quantity)||quantity<1||quantity>20)throw Error("請確認品項、數量、地址及付款方式");
  if(mode==="simulation"&&config.ENABLE_ORDER_SIMULATION!=="1")throw Error("目前未開啟模擬訂單");
  if(!["simulation","live"].includes(mode)||mode==="live"&&!enabled(channel))throw Error("此通路尚未取得正式下單授權");
  const details={channel,shopCode,shop,item,quantity,address,payment,mode};
  let total,externalQuoteId=null,expiresAt=clock()+300000;
  if(mode==="simulation")total=50*quantity+30;
  else{
   const q=await gateway("/quotes",details);
   if(!q.quoteId||!Number.isFinite(q.total)||q.total<=0||!Number.isFinite(Date.parse(q.expiresAt))||Date.parse(q.expiresAt)<=clock())throw Error("平台報價格式錯誤");
   total=q.total;externalQuoteId=q.quoteId;expiresAt=Date.parse(q.expiresAt);
  }
  const id=randomUUID(),q={id,...details,total,externalQuoteId,expiresAt};
  quotes.set(id,q);
  return {id,channel,shop,item,quantity,address,payment,mode,total,expiresAt};
 }
 async function submit(id,confirmed){
  if(!confirmed)throw Error("請先確認報價");
  const q=quotes.get(id);if(!q)throw Error("找不到報價");
  if(orders.has(id))return publicOrder(orders.get(id));
  if(q.expiresAt<=clock())throw Error("報價已過期，請重新取得");
  if(q.submitting)throw Error("訂單處理中，請稍後查詢");
  q.submitting=true;
  try{
   let externalId=null,status="待執行";
   if(q.mode==="live"){
    const result=await gateway("/orders",{quoteId:q.externalQuoteId,idempotencyKey:id,confirmed:true});
    if(!result.orderId||!result.status)throw Error("平台未回傳訂單確認，請向平台核對後再操作");
    externalId=result.orderId;status=result.status;
   }
   const order={id,externalId,status,mode:q.mode,channel:q.channel,shop:q.shop,item:q.item,quantity:q.quantity,total:q.total,createdAt:clock()};
   orders.set(id,order);return publicOrder(order);
  }finally{q.submitting=false;}
 }
 function publicOrder(o){return {...o};}
 async function status(id){
  const o=orders.get(id);if(!o)throw Error("找不到訂單");
  if(o.mode==="simulation"){
   const index=Math.min(3,Math.floor((clock()-o.createdAt)/10000));
   o.status=simulationChain[Math.max(0,index)];
  }else{
   const result=await gateway("/orders/"+encodeURIComponent(o.externalId));
   if(result.status)o.status=result.status;
  }
  return publicOrder(o);
 }
 function getQuote(id){const q=quotes.get(id);if(!q||q.expiresAt<=clock())throw Error("報價不存在或已過期");return {id:q.id,channel:q.channel,shop:q.shop,item:q.item,quantity:q.quantity,address:q.address,payment:q.payment,mode:q.mode,total:q.total,expiresAt:q.expiresAt,submitted:orders.has(id)};}
 return {quote,submit,status,getQuote,capabilities:()=>({foodpanda:enabled("foodpanda"),"Uber Eats":enabled("Uber Eats")})};
}


