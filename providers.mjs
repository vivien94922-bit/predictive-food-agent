import {fetchNearbyShops} from "./foodpanda.mts";

// 資料來源標示：模擬/測試資料必須標 test；未標示來源一律 unknown，
// 不得宣稱為即時真實資訊。只有明確標 real（或經 collectProviders /
// gateway 實際取得）才標 real。
function dataSourceOf(s){
 if(s.dataSource==="test"||s.isTestData===true||s.simulated===true)return "test";
 if(s.dataSource==="real")return "real";
 return "unknown";
}
const DATA_SOURCE_LABELS={real:"平台資料",test:"測試資料",unknown:"來源未標示（非即時確認）"};
const stampRealSource=s=>s.dataSource==="unknown"?{...s,dataSource:"real",dataSourceLabel:DATA_SOURCE_LABELS.real}:s;

export function normalizePartnerShops(data,channel){
 if(!data||!Array.isArray(data.shops))throw Error("資料格式錯誤");
 return data.shops.filter(s=>s&&typeof s.name==="string"&&s.name.trim())
  .map(s=>{
   const dataSource=dataSourceOf(s);
   return {code:String(s.code||s.name),name:s.name.trim(),
    address:typeof s.address==="string"&&s.address.trim()?s.address.trim():null,
    cuisines:Array.isArray(s.cuisines)?s.cuisines.filter(x=>typeof x==="string"&&x.trim()).map(x=>x.trim()):[],
    distanceKm:Number.isFinite(s.distanceKm)&&s.distanceKm>=0?s.distanceKm:null,
    rating:Number.isFinite(s.rating)&&s.rating>=0&&s.rating<=5?s.rating:null,
    deliveryFee:Number.isFinite(s.deliveryFee)&&s.deliveryFee>=0?s.deliveryFee:null,
    minOrderAmount:Number.isFinite(s.minOrderAmount)&&s.minOrderAmount>=0?s.minOrderAmount:null,
    isDeliveryAvailable:s.isDeliveryAvailable===true,isTemporaryClosed:s.isTemporaryClosed===true,
    channel,dataSource,dataSourceLabel:DATA_SOURCE_LABELS[dataSource],
    url:typeof s.url==="string"&&s.url.startsWith("https://")?s.url:null};
  })
  .filter(s=>s.isDeliveryAvailable&&!s.isTemporaryClosed);
}

// 保守的店名正規化：只去掉空白/標點、括號內的分店說明，以及
// 「-信義店」「| 台北門市」這類有分隔符號的分店後綴。
// 不猜測「50嵐信義店」這種無分隔的後綴，避免把不同店硬湊成同一家。
export function normalizeShopName(name){
 if(typeof name!=="string")return "";
 return name.toLowerCase()
  .replace(/[（(【\[][^）)】\]]*[）)】\]]/g,"")
  .replace(/[-–—|/／·・]\s*[^-\-–—|/／·・]*(店|分店|門市)\s*$/,"")
  .replace(/(分店|門市)\s*$/,"")
  .replace(/[\s\-–—|/／·・.,，。'’"“”]/g,"")
  .trim();
}

function cheapestChannel(offers,field){
 // 只要有一邊費用未知，或最低費用平手，就不能宣稱哪邊較便宜。
 if(offers.some(o=>!Number.isFinite(o[field])))return null;
 const min=Math.min(...offers.map(o=>o[field]));
 const winners=offers.filter(o=>o[field]===min);
 return winners.length===1?winners[0].channel:null;
}

// 跨平台同店比較：以正規化店名配對不同平台的同一家店。
// 配不到（只有單一平台）的不回傳，不硬湊。
// 兩邊資料來源不同或未標示時 comparable=false，不給費用比較結論，
// 避免拿測試/未確認費用跟真實資料比。
export function compareShopsAcrossPlatforms(shops){
 if(!Array.isArray(shops))return [];
 const groups=new Map();
 for(const s of shops){
  if(!s||typeof s.name!=="string"||typeof s.channel!=="string")continue;
  const key=normalizeShopName(s.name);
  if(!key)continue;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(s);
 }
 const comparisons=[];
 for(const [normalizedName,group] of groups){
  const channels=[...new Set(group.map(s=>s.channel))];
  if(channels.length<2)continue;
  // 同平台有多家分店時，取距離最近的一家代表該平台。
  const offers=channels.map(channel=>group.filter(s=>s.channel===channel)
   .sort((a,b)=>(a.distanceKm??Infinity)-(b.distanceKm??Infinity))[0])
   .map(s=>{
    const dataSource=dataSourceOf(s);
    return {channel:s.channel,code:s.code??null,name:s.name,
     address:s.address??null,distanceKm:s.distanceKm??null,rating:s.rating??null,
     deliveryFee:s.deliveryFee??null,minOrderAmount:s.minOrderAmount??null,
     dataSource,dataSourceLabel:s.dataSourceLabel||DATA_SOURCE_LABELS[dataSource],
     url:s.url??null};
   });
  const sources=new Set(offers.map(o=>o.dataSource));
  const comparable=sources.size===1&&!sources.has("unknown");
  const feesKnown=comparable&&offers.every(o=>Number.isFinite(o.deliveryFee));
  comparisons.push({name:offers[0].name,normalizedName,offers,comparable,
   cheapestDeliveryFeeChannel:comparable?cheapestChannel(offers,"deliveryFee"):null,
   cheapestMinOrderChannel:comparable?cheapestChannel(offers,"minOrderAmount"):null,
   deliveryFeeDifference:feesKnown
    ?Math.max(...offers.map(o=>o.deliveryFee))-Math.min(...offers.map(o=>o.deliveryFee)):null});
 }
 return comparisons;
}

// A team-operated gateway must supply authorized, location-specific data.
export async function uberFromGateway(lat,lon,config=process.env,request=fetch){
 if(!config.UBER_EATS_DATA_URL)return {status:"not_configured",shops:[]};
 const url=new URL(config.UBER_EATS_DATA_URL);
 if(url.protocol!=="https:")throw Error("資料閘道需使用 HTTPS");
 url.searchParams.set("lat",String(lat));url.searchParams.set("lon",String(lon));
 const headers=config.UBER_EATS_DATA_TOKEN?{Authorization:"Bearer "+config.UBER_EATS_DATA_TOKEN}:{};
 const res=await request(url,{headers,signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error("資料來源暫時無法使用");
 const data=await res.json();
 const shops=normalizePartnerShops(data,"Uber Eats").map(stampRealSource);
 return {status:"connected",shops,fetchedAt:data.fetchedAt||null};
}

// 預設向 foodpanda 取得較寬範圍（480 家）再濾掉歇業店家，避免商圈內
// 鄰近 96 家多為已打烊或非餐飲店家時漏掉指定品牌（如 24 小時麥當勞）。
export async function collectProviders(lat,lon,{foodpanda=fetchNearbyShops,uber=uberFromGateway,limit=480}={}){
 const [fp,ue]=await Promise.allSettled([foodpanda(lat,lon,limit),uber(lat,lon)]);
 const panda=fp.status==="fulfilled"
  ?{status:"connected",fetchedAt:fp.value.fetchedAt||null,
    shops:normalizePartnerShops(fp.value,"foodpanda").map(stampRealSource)}
  :{status:"unavailable",shops:[],fetchedAt:null};
 const eats=ue.status==="fulfilled"
  ?{...ue.value,shops:Array.isArray(ue.value.shops)?ue.value.shops.map(stampRealSource):[]}
  :{status:"unavailable",shops:[],fetchedAt:null};
 const shops=[...panda.shops,...eats.shops];
 return {shops,comparisons:compareShopsAcrossPlatforms(shops),
  sources:{foodpanda:panda.status,uberEats:eats.status},
  fetchedAt:{foodpanda:panda.fetchedAt||null,uberEats:eats.fetchedAt||null}};
}
