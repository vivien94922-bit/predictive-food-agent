import {parseIntent} from "./conversation.mjs";
import {decide} from "./decision.mjs";
import {prepareDraft} from "./order.mjs";
import {createRegistry} from "./tool-registry.mjs";
import {interpretWithTool} from "./llm-tools.mjs";

// Search is injected so production data and clearly labeled test data stay separate.
export async function runAgent({text,previous={},search,details,model=interpretWithTool}){
 const intent=parseIntent(text,previous);
 if(!intent.category&&!intent.brand&&!intent.query){
  try{const parsed=await model(text);if(parsed?.query)intent.query=parsed.query;}catch{/* Keep local parsing available. */}
 }
 const registry=createRegistry({
  searchRestaurants:search,
  rankRecommendations:items=>decide(items,intent),
  prepareOrder:item=>prepareDraft(item,details)
 });
 const trace=[];
 try{
  const items=await registry.call("searchRestaurants",intent);
  trace.push({tool:"searchRestaurants",count:items.length});
  const candidates=await registry.call("rankRecommendations",items);
  trace.push({tool:"rankRecommendations",count:candidates.length});
  const draft=details&&candidates.length?await registry.call("prepareOrder",candidates[0]):null;
  if(draft)trace.push({tool:"prepareOrder"});
  return {intent,candidates,draft,trace,status:draft?"待使用者確認":candidates.length?"待選擇":"無符合候選"};
 }catch(error){return {intent,candidates:[],draft:null,trace,status:"工具執行失敗",error:error.message};}
}
