import {interpretGemini} from "./gemini.mjs";

export async function interpretWithTool(text,{key=process.env.OPENAI_API_KEY,request=fetch}={}){
 if(process.env.GEMINI_API_KEY){
  const {query}=await interpretGemini(text,{request});return {query};
 }
 if(!key)return null;
 const response=await request("https://api.openai.com/v1/chat/completions",{
  method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
  body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-4o-mini",
   messages:[{role:"system",content:"解析飲食需求，使用工具回傳搜尋關鍵字。不要編造店家或價格。"},
    {role:"user",content:text}],
   tools:[{type:"function",function:{name:"parseUserIntent",description:"擷取使用者想吃的品項",
    parameters:{type:"object",properties:{query:{type:"string"}},required:["query"],additionalProperties:false}}}],
   tool_choice:{type:"function",function:{name:"parseUserIntent"}}}),
  signal:AbortSignal.timeout(12000)
 });
 if(!response.ok)throw Error("模型暫時無法使用");
 const call=(await response.json()).choices?.[0]?.message?.tool_calls?.[0];
 if(call?.function?.name!=="parseUserIntent")throw Error("模型工具回應格式錯誤");
 const {query}=JSON.parse(call.function.arguments);
 if(typeof query!=="string"||query.length>80)throw Error("搜尋關鍵字格式錯誤");
 return {query};
}
