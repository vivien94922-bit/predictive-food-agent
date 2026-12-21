export function selectMenuItems(items,{query="",budget=200,hard=[],disliked=[],popular=false}={}){
 const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 const valid=items.filter(i=>i&&typeof i.name==="string"&&typeof i.shop==="string"&&
  ["foodpanda","Uber Eats"].includes(i.channel)&&typeof i.shopCode==="string"&&
  Number.isFinite(i.price)&&i.price>=0&&i.price<=budget&&i.available===true)
  .filter(i=>!terms.length||terms.every(t=>[i.name,i.shop,...(i.tags||[])].join(" ").toLowerCase().includes(t)))
  .filter(i=>![...hard,...disliked].some(t=>t&&[i.name,...(i.ingredients||[]),...(i.allergens||[])].join(" ").includes(t)));
 if(popular){
  const groups=new Map();
  for(const i of valid){
   if(!Number.isFinite(i.orderCount)||i.orderCount<0||!i.period||!i.metricSource)continue;
   const key=[i.channel,i.period,i.metricSource].join("|");
   if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i);
  }
  return [...groups.values()].flatMap(group=>group.sort((a,b)=>b.orderCount-a.orderCount||(a.distanceKm??Infinity)-(b.distanceKm??Infinity)).slice(0,3));
 }
 return valid.sort((a,b)=>(a.distanceKm??Infinity)-(b.distanceKm??Infinity)||a.price-b.price).slice(0,20);
}
export async function searchMenus({lat,lon,query,popular,budget,hard,disliked},config=process.env){
 if(!config.MENU_GATEWAY_URL)return {status:"not_configured",items:[]};
 const url=new URL(config.MENU_GATEWAY_URL);
 if(url.protocol!=="https:")throw Error("菜單閘道需使用 HTTPS");
 for(const [k,v] of Object.entries({lat,lon,query,popular}))url.searchParams.set(k,String(v));
 const headers=config.MENU_GATEWAY_TOKEN?{Authorization:"Bearer "+config.MENU_GATEWAY_TOKEN}:{};
 const r=await fetch(url,{headers,signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error("菜單服務暫時無法使用");
 const data=await r.json();
 if(!Array.isArray(data.items))throw Error("菜單格式錯誤");
 return {status:"connected",items:selectMenuItems(data.items,{query,popular,budget,hard,disliked}),fetchedAt:data.fetchedAt||null};
}
