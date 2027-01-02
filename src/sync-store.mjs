import {createHash} from "node:crypto";
import {mkdir,readFile,writeFile,rename,unlink} from "node:fs/promises";
import {resolve,join} from "node:path";
import pg from "pg";
import {cleanSyncData} from "./sync-data.mjs";
export const validSyncCode=code=>typeof code==="string"&&/^[a-f0-9]{64}$/.test(code);
export function createSyncStore({databaseUrl=process.env.DATABASE_URL,directory=process.env.SYNC_DATA_DIR||resolve(".data/sync")}={}){
 const pool=databaseUrl?new pg.Pool({connectionString:databaseUrl,max:3,connectionTimeoutMillis:8000}):null;
 let ready=null,chain=Promise.resolve();
 const init=()=>ready||=(pool.query("CREATE TABLE IF NOT EXISTS food_agent_sync (id text PRIMARY KEY, revision bigint NOT NULL, data jsonb NOT NULL)").catch(e=>{ready=null;throw e;}));
 const idFor=code=>createHash("sha256").update(code).digest("hex");
 const file=id=>join(directory,id+".json");
 async function fileRead(id){try{return JSON.parse(await readFile(file(id),"utf8"));}catch(e){if(e.code==="ENOENT")return null;throw e;}}
 function serial(fn){const result=chain.then(fn);chain=result.catch(()=>{});return result;}
 async function read(code){
  const id=idFor(code);if(!pool)return fileRead(id);
  await init();const r=await pool.query("SELECT revision, data FROM food_agent_sync WHERE id=$1",[id]);
  return r.rows[0]?{revision:Number(r.rows[0].revision),data:r.rows[0].data}:null;
 }
 async function write(code,revision,input){
  const id=idFor(code),data=cleanSyncData(input),next=revision+1;
  if(JSON.stringify(data).length>300000)throw Error("同步資料過大");
  if(pool){
   await init();const r=revision===0
    ?await pool.query("INSERT INTO food_agent_sync(id,revision,data) VALUES($1,1,$2) ON CONFLICT DO NOTHING RETURNING revision",[id,JSON.stringify(data)])
    :await pool.query("UPDATE food_agent_sync SET revision=$2,data=$3 WHERE id=$1 AND revision=$4 RETURNING revision",[id,next,JSON.stringify(data),revision]);
   return r.rowCount?next:null;
  }
  return serial(async()=>{
   const old=await fileRead(id);if((old?.revision||0)!==revision)return null;
   await mkdir(directory,{recursive:true});const temp=file(id)+".tmp";
   await writeFile(temp,JSON.stringify({revision:next,data}),{mode:0o600});await rename(temp,file(id));return next;
  });
 }
 return {read,write,persistence:pool?"database":"local",close:()=>pool?.end()};
}
