function distanceKm(lat,lon,y,x){
 const r=Math.PI/180,a=Math.sin((y-lat)*r/2)**2+Math.cos(lat*r)*Math.cos(y*r)*Math.sin((x-lon)*r/2)**2;
 return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(Math.max(0,1-a)));
}
export function normalizeGooglePlaces(places,lat,lon,query){
 if(!Array.isArray(places))return [];
 return places.flatMap(p=>{
  const name=p.displayName?.text||"",y=p.location?.latitude,x=p.location?.longitude;
  if(!name||!Number.isFinite(y)||!Number.isFinite(x)||p.businessStatus&&p.businessStatus!=="OPERATIONAL")return [];
  const distance=distanceKm(lat,lon,y,x);if(distance>3)return [];
  // Text Search can return related businesses. Keep only explicit matches for a specific dish.
  if(!name.includes(query))return [];
  let url="";try{const u=new URL(p.googleMapsUri);if(u.protocol==="https:"&&["maps.google.com","www.google.com","google.com"].includes(u.hostname))url=u.href;}catch{}
  return [{name,address:p.formattedAddress||"",distanceKm:Math.round(distance*1000)/1000,
   openNow:typeof p.currentOpeningHours?.openNow==="boolean"?p.currentOpeningHours.openNow:null,
   delivery:typeof p.delivery==="boolean"?p.delivery:null,takeout:typeof p.takeout==="boolean"?p.takeout:null,
   url,attributions:Array.isArray(p.attributions)?p.attributions.filter(a=>typeof a.provider==="string").map(a=>({provider:a.provider,uri:a.providerUri||""})):[]}];
 }).sort((a,b)=>Number(b.openNow===true)-Number(a.openNow===true)||Number(a.openNow===false)-Number(b.openNow===false)||a.distanceKm-b.distanceKm).slice(0,10);
}
export function createGooglePlaces({key=process.env.GOOGLE_MAPS_DEMO_KEY,request=fetch}={}){
 return async (lat,lon,query)=>{
  if(!key)return {status:"not_configured",items:[]};
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<21||lat>26||lon<118||lon>123||
   typeof query!=="string"||!/^[\p{L}\p{N}]{2,20}$/u.test(query))return {status:"invalid",items:[]};
  try{
   const response=await request("https://places.googleapis.com/v1/places:searchText",{method:"POST",
    headers:{"Content-Type":"application/json","X-Goog-Api-Key":key,
     "X-Goog-FieldMask":"places.displayName,places.formattedAddress,places.location,places.businessStatus,places.currentOpeningHours.openNow,places.googleMapsUri,places.delivery,places.takeout,places.attributions"},
    body:JSON.stringify({textQuery:query,languageCode:"zh-TW",regionCode:"TW",pageSize:20,
     locationBias:{circle:{center:{latitude:lat,longitude:lon},radius:3000}}}),signal:AbortSignal.timeout(10000)});
   if(!response.ok)return {status:"unavailable",items:[]};
   const data=await response.json();return {status:"ok",items:normalizeGooglePlaces(data.places,lat,lon,query)};
  }catch{return {status:"unavailable",items:[]};}
 };
}
