import {cleanChatHistory} from "./chat-history.mjs";
const preferenceKeys=["hard","liked","disliked","times","budget","active","setupComplete","shopPreferences","learningProfile","demoPenalties","breakfastScheduleUpdated"];
export function cleanSyncData(value){
 const input=value?.prefs||{},prefs={};
 for(const key of preferenceKeys)if(Object.hasOwn(input,key))prefs[key]=input[key];
 prefs.records=Array.isArray(input.records)?input.records.slice(0,100).map(r=>{
  const record={};for(const key of ["shop","channel","item","category","mode","status"])if(typeof r?.[key]==="string")record[key]=r[key].slice(0,200);
  if(Number.isInteger(r?.feedback?.rating)&&r.feedback.rating>=1&&r.feedback.rating<=5)
   record.feedback={rating:r.feedback.rating,detail:String(r.feedback.detail||"").slice(0,500)};
  return record;
 }):[];
 return {prefs,chat:cleanChatHistory(value?.chat)};
}
