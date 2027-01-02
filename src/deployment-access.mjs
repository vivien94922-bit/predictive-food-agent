import {createHash,timingSafeEqual} from "node:crypto";

const digest=value=>createHash("sha256").update(value).digest();

// Render's public service can protect paid API calls with browser Basic authentication.
export function deploymentAccess(req,password){
 if(!password)return {allowed:true};
 if(!["GET","HEAD","OPTIONS"].includes(req.method)){
  if(req.headers["sec-fetch-site"]==="cross-site")return {allowed:false,status:403};
  if(req.headers.origin){
   try{if(new URL(req.headers.origin).host!==req.headers.host)return {allowed:false,status:403};}
   catch{return {allowed:false,status:403};}
  }
 }
 const expected="Basic "+Buffer.from("demo:"+password).toString("base64");
 const supplied=typeof req.headers.authorization==="string"?req.headers.authorization:"";
 return timingSafeEqual(digest(expected),digest(supplied))?{allowed:true}:{allowed:false,status:401};
}

export function listenHost(env=process.env){
 if(env.RENDER==="true")return "0.0.0.0";
 return env.HOST?.trim()||"0.0.0.0";
}
