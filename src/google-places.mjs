function distanceKm(lat,lon,y,x){
 const r=Math.PI/180,a=Math.sin((y-lat)*r/2)**2+Math.cos(lat*r)*Math.cos(y*r)*Math.sin((x-lon)*r/2)**2;
 return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(Math.max(0,1-a)));
}
const specificTypes={"冰淇淋":"ice_cream_shop","蛋糕":"cake_shop","咖啡":"coffee_shop","拉麵":"ramen_restaurant",
 "水餃":"dumpling_restaurant","火鍋":"hot_pot_restaurant","披薩":"pizza_restaurant"};
const foodTypes=new Set(["food","restaurant","cafe","bakery","confectionery","dessert_shop","dessert_restaurant",
 "ice_cream_shop","cake_shop","pastry_shop","coffee_shop","meal_takeaway","meal_delivery","food_court","snack_bar","candy_store","juice_shop","donut_shop"]);
const isFoodType=t=>foodTypes.has(t)||t.endsWith("_restaurant");
export function normalizeGooglePlaces(places,lat,lon,query){
 if(!Array.isArray(places))return [];
 return places.flatMap(p=>{
  const name=p.displayName?.text||"",y=p.location?.latitude,x=p.location?.longitude;
  if(!name||!Number.isFinite(y)||!Number.isFinite(x)||p.businessStatus&&p.businessStatus!=="OPERATIONAL")return [];
  const distance=distanceKm(lat,lon,y,x);if(distance>3)return [];
  const types=Array.isArray(p.types)?p.types.filter(t=>typeof t==="string"):[];
  const named=name.toLowerCase().includes(query.toLowerCase());
  const typed=Boolean(specificTypes[query]&&types.includes(specificTypes[query]));
  // Text Search also finds relevant businesses whose names do not contain the food.
  // Food-type search results remain unverified menu candidates.
  if(!named&&!typed&&!types.some(isFoodType))return [];
  let url="";try{const u=new URL(p.googleMapsUri);if(u.protocol==="https:"&&["maps.google.com","www.google.com","google.com"].includes(u.hostname))url=u.href;}catch{}
  return [{name,address:p.formattedAddress||"",distanceKm:Math.round(distance*1000)/1000,
   matchBasis:named?"name":typed?"place_type":"search_result",
   openNow:typeof p.currentOpeningHours?.openNow==="boolean"?p.currentOpeningHours.openNow:null,
   delivery:typeof p.delivery==="boolean"?p.delivery:null,takeout:typeof p.takeout==="boolean"?p.takeout:null,
   url,attributions:Array.isArray(p.attributions)?p.attributions.filter(a=>typeof a.provider==="string").map(a=>({provider:a.provider,uri:a.providerUri||""})):[]}];
 }).sort((a,b)=>{
  const strength={name:2,place_type:1,search_result:0};
  return strength[b.matchBasis]-strength[a.matchBasis]||Number(b.openNow===true)-Number(a.openNow===true)||
   Number(a.openNow===false)-Number(b.openNow===false)||a.distanceKm-b.distanceKm;
 }).slice(0,10);
}
export function googleErrorStatus(httpStatus,body){
 const details=Array.isArray(body?.error?.details)?body.error.details:[];
 const reasons=details.map(d=>d.reason).filter(r=>typeof r==="string");
 if(reasons.some(r=>["API_KEY_INVALID","API_KEY_EXPIRED"].includes(r)))return "invalid_key";
 if(reasons.some(r=>["SERVICE_DISABLED","API_DISABLED"].includes(r)))return "api_disabled";
 if(reasons.some(r=>["BILLING_DISABLED","BILLING_NOT_ENABLED"].includes(r)))return "billing_required";
 if(reasons.some(r=>r.startsWith("API_KEY_")))return "key_restricted";
 if(httpStatus===429||body?.error?.status==="RESOURCE_EXHAUSTED")return "quota_exceeded";
 if(httpStatus===401)return "invalid_key";
 if(httpStatus===403)return "key_restricted";
 if(httpStatus===400)return "invalid_request";
 return "unavailable";
}
export function createGooglePlaces({key=process.env.GOOGLE_MAPS_DEMO_KEY,request=fetch}={}){
 return async (lat,lon,query)=>{
  if(!key)return {status:"not_configured",items:[]};
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<21||lat>26||lon<118||lon>123||
   typeof query!=="string"||!/^[\p{L}\p{N}]{2,20}$/u.test(query))return {status:"invalid",items:[]};
  try{
   const response=await request("https://places.googleapis.com/v1/places:searchText",{method:"POST",
    headers:{"Content-Type":"application/json","X-Goog-Api-Key":key,
     "X-Goog-FieldMask":"places.displayName,places.formattedAddress,places.location,places.types,places.businessStatus,places.currentOpeningHours.openNow,places.googleMapsUri,places.delivery,places.takeout,places.attributions"},
    body:JSON.stringify({textQuery:query,languageCode:"zh-TW",regionCode:"TW",pageSize:20,
     locationBias:{circle:{center:{latitude:lat,longitude:lon},radius:3000}}}),signal:AbortSignal.timeout(10000)});
   if(!response.ok){const body=await response.json().catch(()=>null);return {status:googleErrorStatus(response.status,body),items:[]};}
   const data=await response.json();return {status:"ok",items:normalizeGooglePlaces(data.places,lat,lon,query)};
  }catch{return {status:"unavailable",items:[]};}
 };
}
