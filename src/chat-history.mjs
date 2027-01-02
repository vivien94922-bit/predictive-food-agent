export function cleanChatHistory(value){
 if(!Array.isArray(value))return [];
 return value.filter(m=>m&&typeof m.text==="string"&&typeof m.mine==="boolean")
  .slice(-200).map(m=>({text:m.text.slice(0,2000),mine:m.mine}));
}
export function readChatHistory(storage,key){
 try{return cleanChatHistory(JSON.parse(storage.getItem(key)||"null"));}catch{return [];}
}
export function writeChatHistory(storage,key,history){
 try{storage.setItem(key,JSON.stringify(cleanChatHistory(history)));return true;}catch{return false;}
}
