import {geminiPublicMenu} from "./gemini.mjs";

export async function lookupPublicMenu(shop,{item="",key=process.env.OPENAI_API_KEY,geminiKey=process.env.GEMINI_API_KEY,request=fetch}={}){
 let failure={status:"not_configured",items:[]};
 if(geminiKey){
  try{
   const result=await geminiPublicMenu(shop,{request,key:geminiKey,item});
   if(result.items.length||!key)return result;
   failure=result;
  }catch(error){
   failure={status:error.status===429?"rate_limited":error.status===401||error.status===403?"access_denied":"model_unavailable",items:[]};
   if(!key)return failure;
  }
 }
 if(!key)return failure;
 let response;
 try{response=await request("https://api.openai.com/v1/responses",{
  method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
  body:JSON.stringify({model:process.env.OPENAI_WEB_MODEL||"gpt-4.1",
   tools:[{type:"web_search"}],input:"請搜尋台灣店家「"+shop+"」公開菜單。"+
   (item?"查詢品項「"+item+"」，可搜尋 Foodpanda、Uber Eats 公開頁、品牌官網與公開菜單，保留尺寸及套餐差異。":"")+
   "只列有明確來源的品項與新台幣價格。"+
   '回傳 JSON 陣列，每項包含 name、price（數字）、source（來源網址）。找不到確切分店價格就回傳 []。'+
   "這是公開菜單參考價，勿宣稱為外送即時價。"}),
  signal:AbortSignal.timeout(45000)
 });}catch{return {status:"network_error",items:[]};}
 if(!response.ok)return {status:response.status===401?"invalid_key":
  response.status===429?"rate_limited":response.status===403?"access_denied":"model_unavailable",items:[]};
 const data=await response.json();
 const content=(data.output||[]).filter(x=>x.type==="message").flatMap(x=>x.content||[]);
 const urls=new Set(content.flatMap(x=>x.annotations||[]).filter(x=>x.type==="url_citation").map(x=>x.url));
 const text=content.filter(x=>x.type==="output_text").map(x=>x.text).join("");
 let rows;try{rows=JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g,""));}catch{return {status:"no_results",items:[]};}
 const items=Array.isArray(rows)?rows.filter(x=>typeof x.name==="string"&&x.name.length<=80&&
  (!item||x.name.normalize("NFKC").toLowerCase().includes(item.normalize("NFKC").toLowerCase()))&&
  Number.isFinite(x.price)&&x.price>0&&urls.has(x.source)&&/^https:\/\//.test(x.source)).slice(0,12):[];
 return {status:items.length?"found":"no_results",items};
}
