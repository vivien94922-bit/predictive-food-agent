const foodTypes=new Set(["restaurant","fast_food","cafe","food_court","ice_cream"]);
function distanceKm(lat,lon,y,x){
 const r=Math.PI/180,dLat=(y-lat)*r,dLon=(x-lon)*r;
 const a=Math.sin(dLat/2)**2+Math.cos(lat*r)*Math.cos(y*r)*Math.sin(dLon/2)**2;
 return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(Math.max(0,1-a)));
}
export function parseOsmPlaces(rows,lat,lon,query){
 if(!Array.isArray(rows))return [];
 const stem=query.replace(/(飯|便當|餐盒)$/u,"")||query;
 return rows.flatMap(p=>{
  const name=String(p.name||"").trim(),y=Number(p.lat),x=Number(p.lon);
  if(p.category!=="amenity"||!foodTypes.has(p.type)||!name.includes(stem)||
   !Number.isFinite(y)||!Number.isFinite(x)||!Number.isSafeInteger(p.osm_id)||
   !["node","way","relation"].includes(p.osm_type))return [];
  if(stem!==query&&/麵|湯|粥/.test(name)&&!name.includes(query))return [];
  const distance=distanceKm(lat,lon,y,x);if(distance>3)return [];
  return [{name,address:String(p.display_name||"").slice(0,220),distanceKm:Math.round(distance*1000)/1000,
   url:`https://www.openstreetmap.org/${p.osm_type}/${p.osm_id}`}];
 }).sort((a,b)=>Number(b.name.includes(query))-Number(a.name.includes(query))||a.distanceKm-b.distanceKm).slice(0,12);
}
export function createOsmPlaces({request=fetch,clock=Date.now}={}){
 const cache=new Map(),pending=new Map();let nextRequest=0;
 return async (lat,lon,query)=>{
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<21||lat>26||lon<118||lon>123||
   typeof query!=="string"||!/^[\p{L}\p{N}]{2,20}$/u.test(query))return {status:"invalid",items:[]};
  const key=[lat.toFixed(3),lon.toFixed(3),query].join(":");
  const hit=cache.get(key);if(hit&&hit.until>clock())return hit.value;
  if(pending.has(key))return pending.get(key);
  if(pending.size>=4)return {status:"unavailable",items:[]};
  const task=(async()=>{
   const wait=Math.max(0,nextRequest-clock());nextRequest=clock()+wait+1100;
   if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
   try{
    const url=new URL("https://nominatim.openstreetmap.org/search");
    const term=query.replace(/(飯|便當|餐盒)$/u,"")||query;
    for(const [k,v] of Object.entries({q:term,format:"jsonv2",limit:"20",countrycodes:"tw",bounded:"1",
     viewbox:[lon-0.03,lat+0.03,lon+0.03,lat-0.03].join(",")}))url.searchParams.set(k,v);
    const response=await request(url,{headers:{"User-Agent":"PredictiveFoodAgent/1.0 (https://github.com/vivien94922-bit/predictive-food-agent)"},signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error();
    const value={status:"ok",items:parseOsmPlaces(await response.json(),lat,lon,query)};
    if(cache.size>=200)cache.delete(cache.keys().next().value);
    cache.set(key,{until:clock()+900000,value});return value;
   }catch{return {status:"unavailable",items:[]};}
  })().finally(()=>pending.delete(key));
  pending.set(key,task);return task;
 };
}
