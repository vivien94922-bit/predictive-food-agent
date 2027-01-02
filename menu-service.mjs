import {normalizeShopName} from "./providers.mjs";

const CHANNELS=["foodpanda","Uber Eats"];
const stringList=v=>Array.isArray(v)?v.filter(x=>typeof x==="string"&&x.trim()).map(x=>x.trim()):[];
const nonNegative=v=>Number.isFinite(v)&&v>=0?v:null;

// 資料來源標示：模擬/測試資料必須標 test；未標示來源一律 unknown，
// 不得宣稱為即時真實資訊。real 且有 fetchedAt 才算即時確認。
function dataSourceOf(i){
 if(i.dataSource==="test"||i.isTestData===true||i.simulated===true)return "test";
 if(i.dataSource==="real")return "real";
 return "unknown";
}
const DATA_SOURCE_LABELS={real:"平台資料",test:"測試資料",unknown:"來源未標示（非即時確認）"};

// 統一菜單品項格式。價格缺漏/無效、缺店家或平台不明的品項不默默
// 消失：排除在 items 之外，並在 invalid 裡逐筆標記原因與計數。
// 回傳 {status, items, invalid, invalidCount}，
// status: ok（有可用品項）/ empty（輸入為空）/
//         no_valid_items（有輸入但全部無效）/ invalid_input（輸入非陣列）
export function normalizeMenuItems(items,channel){
 if(!Array.isArray(items))return {status:"invalid_input",items:[],invalid:[],invalidCount:0};
 const valid=[],invalid=[];
 for(const i of items){
  const reject=reason=>invalid.push({name:typeof i?.name==="string"?i.name:null,reason});
  if(!i||typeof i!=="object"){reject("not_object");continue;}
  if(typeof i.name!=="string"||!i.name.trim()){reject("missing_name");continue;}
  if(typeof i.shop!=="string"||!i.shop.trim()){reject("missing_shop");continue;}
  const shopCode=typeof i.shopCode==="string"&&i.shopCode.trim()?i.shopCode.trim()
   :Number.isFinite(i.shopCode)?String(i.shopCode):null;
  if(!shopCode){reject("missing_shop_code");continue;}
  const itemChannel=CHANNELS.includes(i.channel)?i.channel
   :CHANNELS.includes(channel)?channel:null;
  if(!itemChannel){reject("unknown_channel");continue;}
  if(i.price==null){reject("missing_price");continue;}
  if(!Number.isFinite(i.price)||i.price<0){reject("invalid_price");continue;}
  // 熱門度沒有期間與來源就不可比，一律清掉，避免宣稱未確認的熱門程度。
  const hasMetric=Number.isFinite(i.orderCount)&&i.orderCount>=0
   &&typeof i.period==="string"&&i.period.trim()
   &&typeof i.metricSource==="string"&&i.metricSource.trim();
  const dataSource=dataSourceOf(i);
  const fetchedAt=typeof i.fetchedAt==="string"&&i.fetchedAt?i.fetchedAt:null;
  valid.push({name:i.name.trim(),shop:i.shop.trim(),shopCode,channel:itemChannel,
   price:i.price,
   description:typeof i.description==="string"&&i.description.trim()?i.description.trim():null,
   tags:stringList(i.tags),ingredients:stringList(i.ingredients),
   allergens:stringList(i.allergens),
   available:i.available===true,
   distanceKm:nonNegative(i.distanceKm),
   orderCount:hasMetric?i.orderCount:null,
   period:hasMetric?i.period.trim():null,
   metricSource:hasMetric?i.metricSource.trim():null,
   dataSource,dataSourceLabel:DATA_SOURCE_LABELS[dataSource],
   fetchedAt,isRealtime:dataSource==="real"&&fetchedAt!=null});
 }
 const status=valid.length?"ok":items.length?"no_valid_items":"empty";
 return {status,items:valid,invalid,invalidCount:invalid.length};
}

export function selectMenuItems(items,{query="",itemQuery="",budget=200,hard=[],disliked=[],liked=[],popular=false}={}){
 const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 const excluded=stringList([...hard,...disliked]).map(t=>t.toLowerCase());
 const preferred=stringList(liked).map(t=>t.toLowerCase());
 const valid=normalizeMenuItems(items).items
  .filter(i=>i.price<=budget&&i.available===true)
  .filter(i=>!terms.length||terms.every(t=>[i.name,i.shop,i.description||"",...i.tags].join(" ").toLowerCase().includes(t)))
  .filter(i=>!itemQuery||[i.name,i.description||"",...i.tags].join(" ").toLowerCase().includes(itemQuery.toLowerCase()))
  .filter(i=>!excluded.some(t=>[i.name,i.description||"",...i.tags,...i.ingredients,...i.allergens].join(" ").toLowerCase().includes(t)));
 if(popular){
  const groups=new Map();
  for(const i of valid){
   if(i.orderCount==null)continue;
   const key=[i.channel,i.period,i.metricSource].join("|");
   if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i);
  }
  return [...groups.values()].flatMap(group=>group.sort((a,b)=>b.orderCount-a.orderCount||(a.distanceKm??Infinity)-(b.distanceKm??Infinity)).slice(0,3));
 }
 const likeScore=i=>{
  if(!preferred.length)return 0;
  const text=[i.name,i.shop,i.description||"",...i.tags,...i.ingredients].join(" ").toLowerCase();
  return preferred.filter(t=>text.includes(t)).length;
 };
 return valid.sort((a,b)=>likeScore(b)-likeScore(a)||(a.distanceKm??Infinity)-(b.distanceKm??Infinity)||a.price-b.price).slice(0,20);
}

// 依使用者選擇的店家取得該店菜單（含未供應品項，以 available 標示）。
// status: ok / empty（該店有紀錄但無可用品項，或輸入為空）/
//         not_found（查無此店）/ invalid_input
export function getShopMenu(items,{channel,shopCode,shop}={}){
 if(!Array.isArray(items))return {status:"invalid_input",channel:channel??null,shopCode:shopCode??null,items:[],invalid:[],invalidCount:0};
 const code=shopCode==null?null:String(shopCode);
 const matches=i=>i&&typeof i==="object"
  &&(!channel||i.channel===channel)
  &&(!code||String(i.shopCode)===code)
  &&(!shop||i.shop===shop);
 const raw=items.filter(matches);
 if(!items.length)return {status:"empty",channel:channel??null,shopCode:code,items:[],invalid:[],invalidCount:0};
 if(!raw.length)return {status:"not_found",channel:channel??null,shopCode:code,items:[],invalid:[],invalidCount:0};
 const {items:menu,invalid,invalidCount}=normalizeMenuItems(raw,channel);
 return {status:menu.length?"ok":"empty",channel:channel??menu[0]?.channel??null,
  shopCode:code??menu[0]?.shopCode??null,shop:menu[0]?.shop??shop??null,
  items:menu,invalid,invalidCount};
}

const normalizeItemName=name=>name.toLowerCase().replace(/[\s\-–—|/／·・.,，。'’"“”]/g,"");

// 跨平台同餐點比價：同店（正規化店名）+ 同餐點名才配對，配不到不硬湊。
// 兩邊資料來源不同或未標示時 comparable=false，不給價差結論，
// 避免拿測試/未確認價格跟真實價格比；同價平手時不宣稱哪邊較便宜。
export function compareMenuItemsAcrossPlatforms(items){
 const {items:valid}=normalizeMenuItems(items);
 const groups=new Map();
 for(const i of valid){
  const shopKey=normalizeShopName(i.shop);
  const itemKey=normalizeItemName(i.name);
  if(!shopKey||!itemKey)continue;
  const key=`${shopKey}|${itemKey}`;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(i);
 }
 const comparisons=[];
 for(const group of groups.values()){
  const channels=[...new Set(group.map(i=>i.channel))];
  if(channels.length<2)continue;
  const offers=channels.map(channel=>group.filter(i=>i.channel===channel)
   .sort((a,b)=>a.price-b.price)[0])
   .map(i=>({channel:i.channel,shop:i.shop,shopCode:i.shopCode,name:i.name,
    price:i.price,available:i.available,dataSource:i.dataSource,
    dataSourceLabel:i.dataSourceLabel,isRealtime:i.isRealtime}))
   .sort((a,b)=>a.price-b.price);
  const sources=new Set(offers.map(o=>o.dataSource));
  const comparable=sources.size===1&&!sources.has("unknown");
  const tied=comparable&&offers.length>=2&&offers[0].price===offers[1].price;
  comparisons.push({shop:offers[0].shop,name:offers[0].name,offers,comparable,
   cheapestChannel:comparable&&!tied?offers[0].channel:null,
   priceDifference:comparable?offers.at(-1).price-offers[0].price:null});
 }
 return comparisons;
}

// 明確啟用 ENABLE_MENU_TEST_DATA=1 時才提供的測試菜單範本（預設關閉）。
// 所有品項一律標示 dataSource: "test"、isRealtime: false，且不捏造熱門銷量。
const TEST_MENU_GROUPS=[
 [/麥當勞|漢堡|速食|摩斯/, [
  {name:"小薯",price:45,description:"現炸馬鈴薯條",tags:["薯條","點心"],ingredients:["馬鈴薯"],allergens:[]},
  {name:"玉米湯",price:45,description:"熱呼呼玉米濃湯",tags:["湯品","清淡"],ingredients:["玉米","牛奶"],allergens:["牛奶"]},
  {name:"麥香雞",price:55,description:"酥脆雞肉搭配生菜",tags:["漢堡"],ingredients:["雞肉","生菜"],allergens:["小麥","蛋"]},
  {name:"大麥克",price:78,description:"雙層牛肉起司漢堡",tags:["漢堡","高蛋白"],ingredients:["牛肉","起司"],allergens:["小麥","牛奶"]},
  {name:"勁辣雞腿堡",price:78,description:"辣味酥脆去骨雞腿",tags:["漢堡","辣味"],ingredients:["雞肉","辣椒"],allergens:["小麥"]}
 ]],
 [/麥味登|早午餐|早餐|豆漿|永和|蛋餅|吐司/, [
  {name:"豆漿",price:25,description:"微糖溫豆漿",tags:["飲料","清淡","高蛋白"],ingredients:["黃豆"],allergens:["大豆"]},
  {name:"原味蛋餅",price:35,description:"現煎古早味蛋餅",tags:["早餐","清淡"],ingredients:["蛋","麵粉"],allergens:["蛋","小麥"]},
  {name:"蘿蔔糕",price:40,description:"雙面焦香蘿蔔糕",tags:["早餐","素食"],ingredients:["白蘿蔔","米"],allergens:[]},
  {name:"鮪魚蛋餅",price:50,description:"香濃鮪魚玉米蛋餅",tags:["早餐","高蛋白"],ingredients:["鮪魚","蛋"],allergens:["魚類","蛋","小麥"]},
  {name:"招牌紅茶",price:25,description:"古早味紅茶",tags:["飲料"],ingredients:["紅茶"],allergens:[]}
 ]],
 [/鹽酥雞|炸雞|炸騙|臭豆腐|串燒|燒烤|宵夜|滷味/, [
  {name:"甜不辣",price:40,description:"外酥內軟炸甜不辣",tags:["炸物","台式"],ingredients:["魚漿"],allergens:["魚類"]},
  {name:"蒜香四季豆",price:45,description:"清爽蒜味蔬菜",tags:["蔬菜","清淡"],ingredients:["四季豆","大蒜"],allergens:[]},
  {name:"鹽酥雞",price:65,description:"現炸九層塔鹽酥雞",tags:["炸物","台式","高蛋白"],ingredients:["雞肉","九層塔"],allergens:[]},
  {name:"酥脆雞排",price:85,description:"厚切脆皮大雞排",tags:["炸物","高蛋白"],ingredients:["雞肉"],allergens:["小麥"]}
 ]],
 [/飲料|茶|咖啡|星巴克|五十嵐|50嵐|迷客夏|可不可|得正|清心|果汁/, [
  {name:"招牌紅茶",price:35,description:"錫蘭紅茶",tags:["飲料","清淡"],ingredients:["紅茶"],allergens:[]},
  {name:"四季春青茶",price:35,description:"無糖清爽高山青茶",tags:["飲料","清淡"],ingredients:["青茶"],allergens:[]},
  {name:"珍珠奶茶",price:60,description:"香濃鮮奶茶加黑糖珍珠",tags:["飲料","甜點"],ingredients:["紅茶","牛奶","粉圓"],allergens:["牛奶"]},
  {name:"拿鐵咖啡",price:75,description:"義式濃縮搭配鮮奶",tags:["飲料","咖啡"],ingredients:["咖啡","牛奶"],allergens:["牛奶"]}
 ]],
 [/麵|拉麵|水餃|鍋貼|八方雲集|火鍋/, [
  {name:"招牌乾麵",price:55,description:"古早味油蔥乾拌麵",tags:["麵","台式"],ingredients:["麵條","青蔥"],allergens:["小麥"]},
  {name:"鮮肉水餃（10顆）",price:70,description:"高麗菜豬肉水餃",tags:["台式","麵"],ingredients:["豬肉","高麗菜"],allergens:["小麥"]},
  {name:"紅燒牛肉麵",price:150,description:"微辣紅燒牛骨湯頭",tags:["麵","台式","辣味"],ingredients:["牛肉","麵條","辣椒"],allergens:["小麥"]},
  {name:"豚骨拉麵",price:160,description:"濃郁豚骨湯頭配溏心蛋",tags:["麵","日式"],ingredients:["麵條","豬肉","蛋"],allergens:["小麥","蛋"]}
 ]],
 [/飯|便當|咖哩|丼|壽司|日式/, [
  {name:"滷肉飯",price:45,description:"香濃手切滷肉飯",tags:["飯","台式"],ingredients:["豬肉","白飯"],allergens:[]},
  {name:"雞肉飯",price:55,description:"清爽手撕雞肉飯",tags:["飯","台式","清淡"],ingredients:["雞肉","白飯"],allergens:[]},
  {name:"招牌雞腿便當",price:120,description:"現炸雞腿配三樣時蔬",tags:["飯","台式","高蛋白"],ingredients:["雞肉","白飯","青菜"],allergens:[]},
  {name:"日式咖哩飯",price:130,description:"溫潤甘口日式咖哩",tags:["飯","日式","咖哩"],ingredients:["咖哩","白飯","馬鈴薯"],allergens:[]}
 ]],
 [/甜點|蛋糕|豆花|冰|鬆餅|泡芙|布丁|烘焙/, [
  {name:"手工原味豆花",price:50,description:"綿密古早味糖水豆花",tags:["甜點","清淡"],ingredients:["黃豆"],allergens:["大豆"]},
  {name:"原味泡芙",price:55,description:"香草卡士達脆皮泡芙",tags:["甜點"],ingredients:["蛋","牛奶","麵粉"],allergens:["蛋","牛奶","小麥"]},
  {name:"焦糖布丁",price:60,description:"手工綿密焦糖布丁",tags:["甜點"],ingredients:["蛋","牛奶"],allergens:["蛋","牛奶"]}
 ]]
];
const FALLBACK_TEST_MENU=[
 {name:"招牌飲品",price:40,description:"店家經典飲品",tags:["飲料","清淡"],ingredients:["紅茶"],allergens:[]},
 {name:"人氣小點",price:55,description:"店家熱賣點心",tags:["點心"],ingredients:["馬鈴薯"],allergens:[]},
 {name:"清淡蔬食餐",price:95,description:"少油少鹽季節時蔬餐",tags:["清淡","素食"],ingredients:["青菜","豆腐"],allergens:["大豆"]},
 {name:"招牌主餐",price:110,description:"店家經典主餐",tags:["主餐","高蛋白"],ingredients:["雞肉","白飯"],allergens:[]}
];

export function buildTestMenuItems({query="",channel,shopCode}={}){
 const shopChannel=CHANNELS.includes(channel)?channel:"foodpanda";
 if(shopCode!=null&&String(shopCode).trim()){
  const shopName=typeof query==="string"&&query.trim()?query.trim():"測試店家";
  const matched=TEST_MENU_GROUPS.find(([re])=>re.test(shopName))?.[1]||FALLBACK_TEST_MENU;
  return matched.map(m=>({...m,shop:shopName,shopCode:String(shopCode).trim(),channel:shopChannel,
   available:true,distanceKm:1,dataSource:"test"}));
 }
 const defaults=[
  ...TEST_MENU_GROUPS[0][1].map(m=>({...m,shop:"麥當勞（測試店）",shopCode:"test-mcd-fp",channel:"foodpanda",available:true,distanceKm:0.8,dataSource:"test"})),
  ...TEST_MENU_GROUPS[0][1].slice(0,3).map(m=>({...m,price:m.price+10,shop:"麥當勞",shopCode:"test-mcd-ue",channel:"Uber Eats",available:true,distanceKm:0.9,dataSource:"test"})),
  ...TEST_MENU_GROUPS[1][1].map(m=>({...m,shop:"麥味登（測試店）",shopCode:"test-mwd-fp",channel:"foodpanda",available:true,distanceKm:0.5,dataSource:"test"})),
  ...TEST_MENU_GROUPS[2][1].map(m=>({...m,shop:"鹽酥雞（測試店）",shopCode:"test-ysj-fp",channel:"foodpanda",available:true,distanceKm:0.6,dataSource:"test"})),
  ...TEST_MENU_GROUPS[3][1].map(m=>({...m,shop:"手搖茶飲（測試店）",shopCode:"test-tea-fp",channel:"foodpanda",available:true,distanceKm:0.7,dataSource:"test"}))
 ];
 return defaults;
}

export async function searchMenus({lat,lon,query,popular,budget,hard,disliked,liked,channel,shopCode},config=process.env,request=fetch){
 if(!config.MENU_GATEWAY_URL){
  if(config.ENABLE_MENU_TEST_DATA==="1"){
   const raw=buildTestMenuItems({query,channel,shopCode});
   const normalized=normalizeMenuItems(raw,channel);
   const code=shopCode==null?null:String(shopCode);
   const scoped=normalized.items.filter(i=>(!channel||i.channel===channel)&&(!code||i.shopCode===code));
   const selected=selectMenuItems(scoped,{query:code?"":query,popular,budget,hard,disliked,liked});
   return {status:"connected",isTestData:true,dataSource:"test",dataSourceLabel:DATA_SOURCE_LABELS.test,
    menuStatus:!raw.length?"empty":selected.length?"ok":"no_match",
    items:selected,invalidCount:normalized.invalidCount,invalid:normalized.invalid,
    comparisons:compareMenuItemsAcrossPlatforms(normalized.items),fetchedAt:null};
  }
  return {status:"not_configured",items:[]};
 }
 const url=new URL(config.MENU_GATEWAY_URL);
 if(url.protocol!=="https:")throw Error("菜單閘道需使用 HTTPS");
 for(const [k,v] of Object.entries({lat,lon,query,popular,channel,shopCode}))
  if(v!=null)url.searchParams.set(k,String(v));
 const headers=config.MENU_GATEWAY_TOKEN?{Authorization:"Bearer "+config.MENU_GATEWAY_TOKEN}:{};
 const r=await request(url,{headers,signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error("菜單服務暫時無法使用");
 const data=await r.json();
 if(!Array.isArray(data.items))throw Error("菜單格式錯誤");
 const fetchedAt=data.fetchedAt||null;
 // gateway 實際取得的品項標 real（除非品項本身已標測試資料）。
 const stamped=data.items.map(i=>i&&typeof i==="object"&&dataSourceOf(i)==="unknown"
  ?{...i,dataSource:"real",fetchedAt:i.fetchedAt||fetchedAt}:i);
 const normalized=normalizeMenuItems(stamped,channel);
 const code=shopCode==null?null:String(shopCode);
 const scoped=normalized.items.filter(i=>(!channel||i.channel===channel)&&(!code||i.shopCode===code));
 const selected=selectMenuItems(scoped,{query,popular,budget,hard,disliked,liked});
 return {status:"connected",
  menuStatus:!data.items.length?"empty":selected.length?"ok":"no_match",
  items:selected,invalidCount:normalized.invalidCount,invalid:normalized.invalid,
  comparisons:compareMenuItemsAcrossPlatforms(normalized.items),fetchedAt};
}
