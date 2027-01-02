import {singleSentence} from "../agent-logic.mjs";

export function geminiModel(){return process.env.GEMINI_MODEL?.trim()||"gemini-3.5-flash-lite";}

export async function geminiContent(prompt,{key=process.env.GEMINI_API_KEY,request=fetch,grounded=false}={}){
 if(!key)throw Error("尚未設定 Gemini API 金鑰");
 const model=geminiModel();
 const body={contents:[{role:"user",parts:[{text:prompt}]}]};
 if(grounded)body.tools=[{google_search:{}}];
 else body.generationConfig={responseMimeType:"application/json"};
 const response=await request("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent",{
  method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},
  body:JSON.stringify(body),signal:AbortSignal.timeout(grounded?45000:15000)
 });
 if(!response.ok){const error=Error("Gemini 查詢失敗");error.status=response.status;throw error;}
 const data=await response.json();
 const candidate=data.candidates?.[0];
 return {text:(candidate?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||"").join(""),
  grounding:candidate?.groundingMetadata||{}};
}
export async function checkGemini(options={}){
 const key=options.key??process.env.GEMINI_API_KEY;
 if(!key)return {status:"not_configured"};
 try{
  const result=await geminiContent('回傳 JSON {"ok":true}',{...options,key});
  if(JSON.parse(result.text).ok!==true)return {status:"unavailable",model:geminiModel()};
  return {status:"connected",model:geminiModel()};
 }catch(error){
  return {status:error.status===401||error.status===403?"access_denied":
   error.status===429?"rate_limited":error.status===404?"model_unavailable":"unavailable",model:geminiModel()};
 }
}

export async function interpretGemini(text,options={}){
 const result=await geminiContent("理解繁體中文飲食需求，口渴代表找飲料。保留明確品牌及品項。"+
  "回傳 JSON {query:string,budget:number|null}，一般正餐或非飲食問題 query 為空。不可編造資料。\n"+text,options);
 const obj=JSON.parse(result.text);
 if(typeof obj.query!=="string"||!(obj.budget==null||Number.isFinite(obj.budget)&&obj.budget>0))throw Error("Gemini 回應格式錯誤");
 return {query:obj.query.slice(0,80),budget:obj.budget??null,model:"gemini"};
}
export async function chatGemini(text,history=[],options={}){
 const result=await geminiContent("你是飯糰助理，用繁體中文親切簡短對話。理解口語與前文。"+
  "先判斷使用者當下真正的需求。單純問候用 chat 回一句簡短招呼。"+
  "避免『今天過得好嗎』『記得照顧自己』『按時吃飯』等制式關懷，除非使用者主動談到。"+
  "需要告知進度時只說目前確實進行的動作，避免重複前文或添加客套話。"+
  "明確想找餐用 food，資訊不足才用 clarify；回覆限一句，最多一個問題。"+
  "回傳 JSON {reply:string,kind:'food'|'chat'|'clarify',query:string}。"+
  "food 時 query 填具體搜尋品項或類別，保留品牌與明確需求。"+
  "使用者只想要一般附近推薦時，kind 為 food 且 query 為空字串。"+
  "聊天與搜尋需求不明確時使用 clarify，提出簡短問題。"+
  "不編造店家、價格或訂單結果，不自行確認下單。無法理解時詢問。\n"+
  JSON.stringify({history,text}),options);
 const obj=JSON.parse(result.text);
 if(!["food","chat","clarify"].includes(obj.kind)||typeof obj.reply!=="string"||typeof obj.query!=="string")
  throw Error("Gemini 回應格式錯誤");
 return {kind:obj.kind,reply:singleSentence(obj.reply).slice(0,160),query:obj.query.slice(0,80)};
}
export async function estimateGemini(shop,item,options={}){
 const result=await geminiContent("估算台灣外送餐點的合理假設價格區間。"+
  "回傳 JSON {unitLow:number,unitHigh:number,deliveryFee:number}，新台幣。"+
  "這是估算，勿聲稱為店家實價。店家與品項："+JSON.stringify({shop,item}),options);
 return JSON.parse(result.text);
}

function extractJsonArray(text){
 const cleaned=String(text||"").trim().replace(/^```(?:json)?\s*|\s*```$/g,"").trim();
 try{return JSON.parse(cleaned);}catch{}
 const match=cleaned.match(/\[[\s\S]*\]/);
 if(!match)return null;
 try{return JSON.parse(match[0]);}catch{return null;}
}

export async function geminiPublicMenu(shop,options={}){
 // 移除平台內部店號（例如「麥當勞 (S338 中壢環中東店)」→「麥當勞（中壢環中東店）」），避免干擾公開菜單搜尋。
 const queryShop=String(shop||"").replace(/\s*[（(][A-Za-z0-9_-]+\s+([^）)]+)[）)]/g,"（$1）").trim();
 const item=typeof options.item==="string"?options.item.trim():"";
 const scope=item?"查詢指定品項「"+item+"」的價格，搜尋 Foodpanda、Uber Eats 公開頁、品牌官網與公開菜單。保留單點、套餐、尺寸差異。":
  "連鎖品牌可查台灣官方公開參考價。";
 const result=await geminiContent("搜尋台灣店家「"+queryShop+"」公開菜單。"+scope+"只列可找到來源的品項與新台幣參考價。"+
  '只回傳 JSON 陣列，每項含 name、price（純數字），不要加額外說明文字。找不到價格回傳 []。不可宣稱為外送即時價。',{...options,grounded:true});
 const rows=extractJsonArray(result.text);
 if(!Array.isArray(rows))return {status:"no_results",items:[]};
 const chunks=result.grounding.groundingChunks||[],supports=result.grounding.groundingSupports||[];
 const items=rows.flatMap(row=>{
  if(typeof row.name!=="string"||!Number.isFinite(row.price)||row.price<=0)return [];
  if(item&&!row.name.normalize("NFKC").toLowerCase().includes(item.normalize("NFKC").toLowerCase()))return [];
  const support=supports.find(s=>s.segment?.text?.includes(row.name)&&(!item||
   supports.some(p=>p.groundingChunkIndices?.some(i=>s.groundingChunkIndices?.includes(i))&&
    new RegExp("(^|[^0-9])"+row.price+"([^0-9]|$)").test(p.segment?.text||""))));
  const source=support?.groundingChunkIndices?.map(i=>chunks[i]?.web?.uri).find(u=>typeof u==="string"&&u.startsWith("https://"));
  return source?[{name:row.name,price:row.price,source}]:[];
 }).slice(0,3);
 return {status:items.length?"found":"no_results",items};
}
