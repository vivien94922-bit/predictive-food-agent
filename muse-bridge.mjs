import readline from "node:readline";
import {pathToFileURL} from "node:url";
const definitions=[
 {name:"find_shops",description:"查詢定位附近的外送店家。需提供使用者同意的位置。",inputSchema:{type:"object",properties:{lat:{type:"number"},lon:{type:"number"}},required:["lat","lon"]}},
 {name:"find_items",description:"搜尋授權菜單品項。popular=true 僅回傳有統計來源的排行。",inputSchema:{type:"object",properties:{lat:{type:"number"},lon:{type:"number"},query:{type:"string"},budget:{type:"number"},popular:{type:"boolean"}},required:["lat","lon","query","budget"]}},
 {name:"prepare_order",description:"取得正式報價，回傳使用者確認頁面。此工具不會送單或扣款。",inputSchema:{type:"object",properties:{channel:{type:"string",enum:["foodpanda","Uber Eats"]},shopCode:{type:"string"},shop:{type:"string"},item:{type:"string"},quantity:{type:"integer",minimum:1,maximum:20},address:{type:"string"},payment:{type:"string"}},required:["channel","shopCode","shop","item","quantity","address","payment"]}},
 {name:"order_status",description:"查詢使用者確認後的訂單狀態。",inputSchema:{type:"object",properties:{id:{type:"string"}},required:["id"]}}
];
export async function callTool(name,args,base=process.env.FOOD_AGENT_URL||"http://127.0.0.1:3000",request=fetch){
 const root=base.replace(/\/$/,"");
 async function api(path,body){
  const r=await request(root+path,{method:body?"POST":"GET",headers:{"Content-Type":"application/json"},
   body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});
  const data=await r.json();if(!r.ok)throw Error(data.error||"飯糰助理服務無法使用");return data;
 }
 if(name==="find_shops")return api("/api/shops?"+new URLSearchParams({lat:args.lat,lon:args.lon}));
 if(name==="find_items")return api("/api/menu/search",{...args,hard:[],disliked:[],popular:args.popular===true});
 if(name==="prepare_order"){
  const q=await api("/api/quotes",{...args,mode:"live"});
  return {quoteId:q.id,total:q.total,expiresAt:q.expiresAt,confirmationUrl:root+"/?quote="+encodeURIComponent(q.id),status:"等待使用者確認"};
 }
 if(name==="order_status")return api("/api/orders/"+encodeURIComponent(args.id));
 throw Error("未知工具");
}
export async function handleRpc(message,call=callTool){
 const {id,method,params={}}=message;
 if(id==null)return null;
 const result=value=>({jsonrpc:"2.0",id,result:value});
 if(method==="initialize")return result({protocolVersion:["2024-11-05","2025-03-26","2025-06-18","2025-11-25"].includes(params.protocolVersion)?params.protocolVersion:"2025-03-26",
  capabilities:{tools:{}},serverInfo:{name:"predictive-food-agent",version:"1.0.0"}});
 if(method==="ping")return result({});
 if(method==="tools/list")return result({tools:definitions});
 if(method==="tools/call"){
  try{const data=await call(params.name,params.arguments||{});return result({content:[{type:"text",text:JSON.stringify(data)}]});}
  catch(e){return result({isError:true,content:[{type:"text",text:e.message}]});}
 }
 return {jsonrpc:"2.0",id,error:{code:-32601,message:"Method not found"}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const lines=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
 for await(const line of lines){
  try{const response=await handleRpc(JSON.parse(line));if(response)process.stdout.write(JSON.stringify(response)+"\n");}
  catch{process.stdout.write(JSON.stringify({jsonrpc:"2.0",id:null,error:{code:-32700,message:"Parse error"}})+"\n");}
 }
}
