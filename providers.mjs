import {fetchNearbyShops} from "./foodpanda.mts";

export function normalizePartnerShops(data,channel){
 if(!data||!Array.isArray(data.shops))throw Error("資料格式錯誤");
 return data.shops.filter(s=>s&&typeof s.name==="string"&&s.name.trim()&&Array.isArray(s.cuisines))
  .map(s=>({code:String(s.code||s.name),name:s.name,cuisines:s.cuisines.filter(x=>typeof x==="string"),
   distanceKm:Number.isFinite(s.distanceKm)&&s.distanceKm>=0?s.distanceKm:null,
   rating:Number.isFinite(s.rating)&&s.rating>=0&&s.rating<=5?s.rating:null,
   deliveryFee:Number.isFinite(s.deliveryFee)&&s.deliveryFee>=0?s.deliveryFee:null,
   minOrderAmount:Number.isFinite(s.minOrderAmount)&&s.minOrderAmount>=0?s.minOrderAmount:null,
   isDeliveryAvailable:s.isDeliveryAvailable===true,isTemporaryClosed:s.isTemporaryClosed===true,
   channel,url:typeof s.url==="string"&&s.url.startsWith("https://")?s.url:null}))
  .filter(s=>s.isDeliveryAvailable&&!s.isTemporaryClosed);
}

// A team-operated gateway must supply authorized, location-specific data.
export async function uberFromGateway(lat,lon,config=process.env){
 if(!config.UBER_EATS_DATA_URL)return {status:"not_configured",shops:[]};
 const url=new URL(config.UBER_EATS_DATA_URL);
 if(url.protocol!=="https:")throw Error("資料閘道需使用 HTTPS");
 url.searchParams.set("lat",String(lat));url.searchParams.set("lon",String(lon));
 const headers=config.UBER_EATS_DATA_TOKEN?{Authorization:"Bearer "+config.UBER_EATS_DATA_TOKEN}:{};
 const res=await fetch(url,{headers,signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error("資料來源暫時無法使用");
 const data=await res.json();
 return {status:"connected",shops:normalizePartnerShops(data,"Uber Eats"),fetchedAt:data.fetchedAt||null};
}

export async function collectProviders(lat,lon,{foodpanda=fetchNearbyShops,uber=uberFromGateway}={}){
 const [fp,ue]=await Promise.allSettled([foodpanda(lat,lon),uber(lat,lon)]);
 const panda=fp.status==="fulfilled"?{status:"connected",shops:normalizePartnerShops(fp.value,"foodpanda"),fetchedAt:fp.value.fetchedAt||null}:{status:"unavailable",shops:[]};
 const eats=ue.status==="fulfilled"?ue.value:{status:"unavailable",shops:[]};
 return {shops:[...panda.shops,...eats.shops],sources:{foodpanda:panda.status,uberEats:eats.status},
  fetchedAt:{foodpanda:panda.fetchedAt||null,uberEats:eats.fetchedAt||null}};
}
