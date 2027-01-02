import {cleanSyncData} from "./sync-data.mjs";
export function createSyncClient({storage,key,request=fetch,makeCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("")}){
 const metaKey=key+"-sync",chatKey=key+"-chat";
 const read=k=>{try{return JSON.parse(storage.getItem(k)||"null");}catch{return null;}};
 const write=(k,v)=>storage.setItem(k,JSON.stringify(v));
 let state=read(metaKey),timer=null,running=null,stamp=0,status=state?"linked":"local";
 const persist=()=>write(metaKey,state);
 const snapshot=()=>cleanSyncData({prefs:read(key)||{},chat:read(chatKey)||[]});
 function apply(data){
  const clean=cleanSyncData(data),local=read(key)||{};
  const records=clean.prefs.records.map(r=>{
   const prior=(local.records||[]).find(x=>x.shop===r.shop&&x.item===r.item&&x.mode===r.mode);
   return prior?{...prior,...r}:r;
  });
  write(key,{...local,...clean.prefs,records});write(chatKey,clean.chat);
 }
 async function call(body){
  const r=await request("/api/sync",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  const data=await r.json();if(!r.ok)throw Error(data.status||"unavailable");return data;
 }
 async function push(){
  if(!state||!state.dirty||status==="conflict")return;
  if(running)return running;
  const code=state.code,revision=state.revision,version=stamp;
  running=(async()=>{
   try{
    const result=await call({action:"push",code,revision,data:snapshot()});
    if(state?.code!==code)return;
    state.revision=result.revision;state.persistence=result.persistence;state.dirty=stamp!==version;persist();status="linked";
   }catch(e){status=e.message==="conflict"?"conflict":"offline";}
  })().finally(()=>{running=null;if(state?.dirty&&status==="linked")schedule();});
  return running;
 }
 function schedule(){clearTimeout(timer);if(state&&status!=="conflict")timer=setTimeout(push,800);}
 function markDirty(){if(!state)return;stamp++;state.dirty=true;persist();schedule();}
 async function restore(){
  if(!state?.code)return;
  if(state.dirty){await push();return;}
  try{
   const result=await call({action:"pull",code:state.code});
   if(result.revision>state.revision){apply(result.data);state.revision=result.revision;}
   state.persistence=result.persistence;persist();status="linked";
  }catch{status="offline";}
 }
 async function create(){
  const code=makeCode(),result=await call({action:"push",code,revision:0,data:snapshot()});
  state={code,revision:result.revision,persistence:result.persistence,dirty:false};persist();status="linked";return code;
 }
 async function connect(code){
  const result=await call({action:"pull",code});
  write(key+"-sync-backup",{prefs:read(key),chat:read(chatKey)});
  apply(result.data);state={code,revision:result.revision,persistence:result.persistence,dirty:false};persist();status="linked";
 }
 function disconnect(){clearTimeout(timer);state=null;storage.removeItem(metaKey);status="local";}
 return {restore,create,connect,disconnect,markDirty,push,get state(){return state;},get status(){return status;}};
}
