export function isGeneralRecommendation(text){
 return /^(推薦|推薦一下|推薦前三名|幫我推薦|幫我推薦一下|找餐點|想吃什麼|想吃甚麼|吃什麼|吃甚麼|幫我找附近餐點|今天吃什麼|想吃飯|晚餐|午餐|正常用餐時間|肚子餓了|我肚子餓了|我餓了|幫我訂餐|要幫我訂餐|幫我找餐|要|好啊)[？?。！!\s]*$/.test(text.trim());
}
export function distinctShops(items,nameOf=x=>x.name,limit=3){
 const seen=new Set();
 return items.filter(item=>{
  const name=String(nameOf(item)||"").trim().toLowerCase();
  if(!name||seen.has(name))return false;
  seen.add(name);return true;
 }).slice(0,limit);
}
function requestedFood(text){
 const match=String(text).trim().match(/^(?:我)?(?:現在|今天)?(?:想要吃|想要喝|想吃|想喝|要吃|要喝|想找|幫我找)([^，,。！!？?\s]{2,30})/u);
 if(!match)return "";
 let food=match[1].replace(/(?:預算|不超過|上限|不要|不加|不吃).*$/u,"");
 food=food.replace(/^(?:(?:附近(?:的)?|好吃的|好喝的|一些|一點|一[碗份杯個條串盒]))+/u,"");
 if(food.length<2||/^(甜點|甜品|飲料|早餐|午餐|晚餐|宵夜|點心|餐點|附近餐點|咖哩|咖喱|火鍋|什麼|甚麼|東西)$/.test(food)||
  /附近有|什麼|甚麼|推薦|好吃的$/.test(food))return "";
 return food;
}
export function intentOf(text){
 const budget=text.match(/(?:預算|不超過|上限)\s*(\d{2,4})/)||text.match(/(\d{2,4})\s*元/);
 const categories=[
  ["甜點",/甜點|甜品|蛋糕|泡芙|布丁|冰淇淋|冰品|甜甜圈|鬆餅|馬卡龍|dessert/i],
  ["咖哩",/咖哩|咖喱|咖哩飯|咖哩麵/],
  ["飲料",/口渴|好渴|很渴|有點渴|超渴|渴了|嘴巴好乾|喉嚨好乾|想喝|喝水|紅茶|綠茶|拿鐵|咖啡|奶茶|飲料|波霸|茶飲/],
  ["早餐",/早餐|蛋餅|飯糰|吐司/],
  ["火鍋",/火鍋|涮涮鍋/],
  ["麵",/拉麵|牛肉麵|麵食|麵/],
  ["飯",/便當|丼飯|雞肉飯|飯/]
 ];
 const category=categories.find(([,re])=>re.test(text))?.[0]||"";
 const brand=["麥當勞","摩斯漢堡","星巴克","清心福全","五十嵐","迷客夏","可不可","得正","龜記","八方雲集","爭鮮"].find(b=>text.includes(b))||"";
 const result={category,brand,budget:budget?Number(budget[1]):null};
 const riceDish=text.match(/(排骨|雞腿|雞肉|滷肉|控肉|燒肉|炸雞|豬排)(飯|便當|餐盒)/);
 if(riceDish&&!brand)result.query=riceDish[0];
 // Preserve the requested dessert even when its name contains a broad category such as 蛋糕.
 const dessert=text.match(/雞蛋糕|雞蛋仔|珍珠奶酪|雞蛋布丁|甜甜圈|冰淇淋|馬卡龍|舒芙蕾|可麗餅|鬆餅|泡芙|布丁|豆花|蛋糕/);
 if(dessert&&!brand&&!riceDish)result.query=dessert[0];
 const specificDish=text.match(/牛肉麵|酸辣粉|義大利麵|雞肉飯|咖哩飯|咖喱飯|水餃|鍋貼|壽司/);
 if(specificDish&&!brand&&!riceDish&&!dessert)result.query=specificDish[0];
 const requested=requestedFood(text);
 if(requested&&!brand)result.query=requested;
 if(requested&&brand&&requested.startsWith(brand)&&requested.length>brand.length+1)result.query=requested.slice(brand.length);
 if(!category&&!brand){
  const match=text.trim().match(/^(?:我)?(?:現在)?(?:想吃|想喝|想找|幫我找|找)([\p{L}\p{N}]{2,20})(?:[，,。！!]|$)/u);
  if(match&&!/^(東西|什麼|甚麼|點東西|附近餐點|飯)$/.test(match[1]))result.query=match[1];
 }
 return result;
}
const categoryTerms={"甜點":["甜點","甜品","蛋糕","烘焙","冰品","冰淇淋","dessert","bakery"],"咖哩":["咖哩","咖喱","印度料理","日式咖哩","curry"],"飲料":["飲料","茶","咖啡","甜品","果汁","手搖"],"早餐":["早餐","早午餐","漢堡","三明治"],"火鍋":["火鍋","鍋物"],"麵":["麵","中式","日式","拉麵"],"飯":["飯","便當","中式","日式"]};
export function shopMatchStrength(shop,query){
 const haystack=[shop.name,...(shop.cuisines||[])].join(" ").toLowerCase();
 const term=String(query||"").trim().toLowerCase();
 if(!term)return 0;
 if(haystack.includes(term))return 3;
 if(term==="冰淇淋"&&/冰品|霜淇淋|ice[ _-]?cream/.test(haystack))return 2;
 const rice=term.match(/^(排骨|雞腿|雞肉|滷肉|控肉|燒肉|炸雞|豬排)(飯|便當|餐盒)$/);
 if(rice){
  if(haystack.includes(rice[1]))return 2;
  if(/便當|餐盒|飯盒|自助餐|快餐/.test(haystack)&&!/甜點|甜品|咖啡|飲料|麵店/.test(haystack))return 1;
 }
 return 0;
}
export function mapsSearchUrl(query,area=""){
 const url=new URL("https://www.google.com/maps/search/");
 url.searchParams.set("api","1");
 url.searchParams.set("query",[String(query||"餐廳").slice(0,100),String(area||"").slice(0,30)].filter(Boolean).join(" "));
 return url.href;
}
export function foodpandaSearchUrl(query,location){
 const url=new URL("https://www.foodpanda.com.tw/restaurants/new");
 url.search=new URLSearchParams({lat:String(location.lat),lng:String(location.lon),
  vertical:"restaurants",expedition:"delivery",query:String(query).trim().slice(0,100)}).toString();
 return url.href;
}
export function mealRecommendationContext(now,times=["08:30","12:00","18:00","22:00","15:00"],rain=false){
 const labels=["早餐","午餐","晚餐","宵夜","點心"];
 const terms=[["早餐","早午餐","吐司","三明治","飯糰"],["飯","便當","麵","咖哩","中式","日式"],
  ["飯","便當","麵","咖哩","火鍋","中式","日式"],["小吃","麵","鹽酥雞","滷味","宵夜"],
  ["甜點","飲料","咖啡","小吃","烘焙"]];
 const minute=now.getHours()*60+now.getMinutes();
 const slots=times.map((t,index)=>{const [h,m]=String(t).split(":").map(Number);return {index,minute:h*60+m};})
  .filter(s=>Number.isFinite(s.minute)).sort((a,b)=>a.minute-b.minute);
 const slot=slots.filter(s=>s.minute<=minute).at(-1)||slots[0]||{index:0};
 return {meal:labels[slot.index]||"",terms:[...(terms[slot.index]||[]),...(rain?["湯","火鍋","麵"]:[])]};
}

// Only suggest names returned by a currently available shop or its menu source.
export function liveFoodSuggestions(shops,items=[],preferences={}){
 const ranked=rankNearby(shops,{category:"",brand:""},preferences.budget||200,preferences.records||[],preferences);
 const suggestions=[];
 for(const shop of ranked){
  const menu=items.filter(i=>i&&i.available===true&&i.shopCode===shop.code&&i.channel===shop.channel&&
   typeof i.name==="string"&&i.name.trim()&&Number.isFinite(i.price)&&i.price>0&&i.price<=(preferences.budget||200));
  if(menu.length){
   for(const item of menu.slice(0,3))suggestions.push({label:item.name,shop:shop.name,price:item.price,kind:"menu"});
  }else{
   for(const cuisine of (shop.cuisines||[]).filter(c=>typeof c==="string"&&c.trim()).slice(0,2))
    suggestions.push({label:cuisine,shop:shop.name,kind:"cuisine"});
  }
 }
 return suggestions.slice(0,9);
}

export function describeWeather(current){
 if(!current||!Number.isFinite(current.temperature_2m)||!Number.isFinite(current.weather_code))return "天氣暫時無法取得";
 const code=current.weather_code;
 const label=code===0?"晴":code<=3?"多雲":code===45||code===48?"霧":
  [71,73,75,77,85,86].includes(code)?"降雪":code>=95?"雷雨":code>=51?"下雨":"天氣不明";
 return label+" "+current.temperature_2m+"°C";
}
export function rankNearby(shops,intent,budget=200,records=[],preferences={}){
 const terms=intent.query?[intent.query]:(categoryTerms[intent.category]||[]);
 const excluded=[...(preferences.hard||[]),...(preferences.disliked||[])].filter(Boolean);
 const liked=(preferences.liked||[]).filter(Boolean);
 const eligible=shops.filter(s=>s.isDeliveryAvailable&&!s.isTemporaryClosed)
 .filter(s=>!intent.brand||s.name.includes(intent.brand))
 .filter(s=>!excluded.some(t=>[s.name,...(s.cuisines||[])].join(" ").includes(t)))
 .filter(s=>!terms.length||(intent.query?shopMatchStrength(s,intent.query)>0:terms.some(t=>[s.name,...(s.cuisines||[])].join(" ").toLowerCase().includes(t.toLowerCase()))))
 .filter(s=>s.minOrderAmount==null||s.minOrderAmount+(s.deliveryFee||0)<=budget)
 .map(s=>({shop:s,score:-(preferences.disliked||[]).filter(t=>t&&[s.name,...(s.cuisines||[])].join(" ").includes(t)).length*3+liked.filter(t=>[s.name,...(s.cuisines||[])].join(" ").includes(t)).length*2+(s.rating??0)*2-(s.distanceKm??10)*1.5-(s.deliveryFee??30)/25-2*feedbackPenalty(preferences.demoPenalties,[s.name,...(s.cuisines||[])]) + (preferences.shopPreferences?0:records.filter(r=>r.shop===s.name&&r.feedback).reduce((n,r)=>n+(r.feedback.rating<=2?-3:1),0))}));
 const matchesContext=s=>(preferences.contextTerms||[]).some(t=>[s.name,...(s.cuisines||[])].join(" ").toLowerCase().includes(t.toLowerCase()));
 const ranked=eligible
 .map(entry=>({...entry,score:entry.score+shopPreferenceScore(preferences.shopPreferences,entry.shop.name,entry.shop.channel)}))
 .sort((a,b)=>(intent.query?shopMatchStrength(b.shop,intent.query)-shopMatchStrength(a.shop,intent.query):0)||
  (preferences.shopPreferences?compareShopPreference(a.shop,b.shop,preferences.shopPreferences):0)||
  (preferences.contextTerms?.length?Number(matchesContext(b.shop))-Number(matchesContext(a.shop)):0)||
  (preferences.nearestFirst?((a.shop.distanceKm??Infinity)-(b.shop.distanceKm??Infinity)||b.score-a.score):b.score-a.score)).map(x=>x.shop);
 const hasSpecific=intent.query&&ranked.some(s=>shopMatchStrength(s,intent.query)>=2);
 return distinctShops(hasSpecific?ranked.filter(s=>shopMatchStrength(s,intent.query)>=2):ranked);
}
export function makeRequest(draft,confirmed){
 if(!confirmed||!draft.shop||!draft.item||!draft.address||!draft.payment||!Number.isFinite(draft.total)||draft.total<=0)throw Error("請完成確認資料");
 return {...draft,status:"待執行",submitted:false};
}
export function learnFeedback(record,feedback){
 return {...record,feedback:{...feedback},preference:feedback.again==="否"||feedback.rating<=2?"降低此品項推薦":"保留正向偏好"};
}
export function mealFeedback(rating,detail=""){
 const value=Number(rating);
 if(!Number.isInteger(value)||value<1||value>5)throw Error("請選擇 1–5 顆星。");
 if(typeof detail!=="string"||detail.trim().length>500)throw Error("改善建議請限制在 500 字內。");
 return {rating:value,detail:detail.trim()};
}
export function isDeliveredStatus(status){
 const text=String(status||"");
 return !/未|尚未|取消|失敗|not\s+delivered|cancel|fail/i.test(text)&&/已送達|^送達$|\bdelivered\b/i.test(text);
}
export function updateDemoPenalties(penalties,record,previousRating,rating){
 const next={...(penalties||{})};
 const before=Number.isInteger(previousRating)&&previousRating<=2;
 const after=rating<=2;
 if(before===after)return next;
 for(const key of new Set([record.shop,record.item,record.category].filter(Boolean))){
  const count=Math.max(0,(next[key]||0)+(after?1:-1));
  if(count)next[key]=count;else delete next[key];
 }
 return next;
}
export function shopPreferenceKey(name,channel=""){
 return JSON.stringify([String(channel||"").trim(),String(name||"").trim()]);
}
export function updateShopPreference(weights,record,previousRating,rating){
 const next={...(weights||{})};
 if(!record?.shop)return next;
 const key=shopPreferenceKey(record.shop,record.channel);
 const current=next[key]||{count:0,sum:0};
 const valid=n=>Number.isInteger(n)&&n>=1&&n<=5;
 let count=current.count,sum=current.sum;
 if(valid(previousRating)&&count>0){count--;sum-=previousRating;}
 if(valid(rating)){count++;sum+=rating;}
 if(count>0)next[key]={count,sum};else delete next[key];
 return next;
}
export function shopPreferenceScore(weights,name,channel){
 const keys=new Set([shopPreferenceKey(name,channel),shopPreferenceKey(name,"")]);
 let count=0,sum=0;
 for(const key of keys){const entry=weights?.[key];if(entry&&entry.count>0){count+=entry.count;sum+=entry.sum;}}
 return count?2*(sum-3*count)/(count+2):0;
}
export function compareShopPreference(a,b,weights){
 const score=s=>shopPreferenceScore(weights,s.name,s.channel);
 const distance=s=>Number.isFinite(s.distanceKm)?s.distanceKm:Infinity;
 const delta=score(b)-score(a);
 if(delta)return delta;
 const x=distance(a),y=distance(b);
 return x===y?0:x-y;
}
export function rebuildShopPreferences(records=[]){
 return records.reduce((weights,r)=>r.feedback?updateShopPreference(weights,r,undefined,r.feedback.rating):weights,{});
}


export function withDeadline(start,ms){
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error("等待逾時")),ms);
  Promise.resolve().then(start).then(v=>{clearTimeout(timer);resolve(v);},e=>{clearTimeout(timer);reject(e);});
 });
}

export function locationErrorMessage(code){
 if(code===1)return "定位權限遭拒。請在網址列的網站設定允許位置，再按重新定位。";
 if(code===2)return "裝置無法取得位置。請確認 Windows 位置服務已開啟，再重試。";
 if(code===3)return "定位逾時。請確認位置服務與網路後重試。";
 return "定位未完成。請確認瀏覽器及 Windows 位置權限後重試。";
}

export function distanceMeters(a,b){
 if(!a||!b)return Infinity;
 const rad=n=>n*Math.PI/180;
 const dlat=rad(b.lat-a.lat),dlon=rad(b.lon-a.lon);
 const h=Math.sin(dlat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dlon/2)**2;
 return 6371000*2*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)));
}
export function mealWindow(now,times){
 const minutes=now.getHours()*60+now.getMinutes();
 const day=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 let best=null;
 for(const offset of [-1,0,1])for(let i=0;i<times.length;i++){
  const [h,m]=times[i].split(":").map(Number);
  if(!Number.isFinite(h)||!Number.isFinite(m))continue;
  const date=new Date(day);date.setDate(date.getDate()+offset);date.setHours(h,m,0,0);
  const delta=(now-date)/60000;
  if(delta>=0&&delta<=120&&(!best||delta<best.delta))best={index:i,date,delta,key:date.getFullYear()+"-"+(date.getMonth()+1)+"-"+date.getDate()+":"+i};
 }
 return best;
}
export function inQuietTime(hh,a,b){
 if(a===b)return false;
 return a<b?hh>=a&&hh<b:hh>=a||hh<b;
}
export function parseCalendar(ics,classify){
 const unfolded=ics.replace(/\r?\n[ \t]/g,"");
 const events=[];
 for(const block of unfolded.split("BEGIN:VEVENT").slice(1)){
  const part=block.split("END:VEVENT")[0];
  const field=name=>part.match(new RegExp("^"+name+"(?:;[^:\\r\\n]+)?:([^\\r\\n]*)","m"))?.[1]?.trim()||"";
  const start=field("DTSTART"),summary=field("SUMMARY"),uid=field("UID");
  const m=start.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?/);
  if(!m||!uid||!summary)continue;
  const [,y,mo,d,h,mi,sec,z]=m;
  const date=z?new Date(Date.UTC(+y,+mo-1,+d,+h,+mi,+(sec||0))):new Date(+y,+mo-1,+d,+h,+mi,+(sec||0));
  if(!Number.isFinite(date.getTime()))continue;
  const kind=typeof classify==="function"?classify(summary):/咖啡|朋友|聚會|約會|聚餐|coffee|café|cafe/i.test(summary)?"social":"other";
  if(kind==="social"||kind==="busy"){
   events.push({id:uid+":"+date.toISOString(),start:date.toISOString(),kind:kind==="social"?"社交行程":"busy"});
  }
 }
 return events;
}
export function reminderDecision({now,times,closed,active,quietStart,quietEnd,events=[],seen={},home=false,rain=false}){
 if(!active)return null;
 const hh=String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
 if(quietStart&&quietEnd&&inQuietTime(hh,quietStart,quietEnd))return null;
 const event=events.find(e=>!seen[e.id]&&new Date(e.start)-now<=60*60000&&new Date(e.start)-now>=-30*60000);
 if(event)return {type:"social",key:event.id};
 const meal=mealWindow(now,times);
 if(meal&&!closed[meal.key])return {type:"meal",key:meal.key,index:meal.index,context:home&&rain?"下雨且在家":"接近用餐時間"};
 return null;
}

export function mealGreeting(now){
 const hour=now.getHours();
 const greeting=hour<6?"凌晨好":hour<12?"早安":hour<18?"下午好":"晚上好";
 return "寶寶"+greeting+"。";
}
export function orderProgressMessage(mode){
 return mode==="simulation"?"寶寶，等我一下，正在模擬送出訂單。":"寶寶，等我一下，正在送出訂單。";
}
export function mealPrompt(index,{suggestion=null,rainAtHome=false}={}){
 const meal=["早餐","午餐","晚餐","宵夜","點心"][index]||"用餐";
 if(suggestion?.shop&&suggestion?.label){
  return "寶寶，"+(rainAtHome?"外面下雨了，":"")+"要看看附近「"+suggestion.shop+"」的「"+suggestion.label+"」嗎？";
 }
 return "寶寶，"+(rainAtHome?"外面下雨了，":"")+meal+"時間到了，要幫你找附近營業中的餐點嗎？";
}
export function isSocialGreeting(text){
 return /^(?:你好|您好|嗨|哈囉|哈啰|早安|午安|晚安|早上好|下午好|晚上好|hello|hi)[，,。！!？?\s]*$/i.test(text.trim());
}
export function singleSentence(text){
 const clean=String(text||"").trim().replace(/\s+/g," ");
 return clean.match(/^.*?[。！？!?]/)?.[0]||clean;
}
export function greetingChoices(){
 return [{label:"要",action:"recommend"},{label:"不要",action:"decline"}];
}

export function validateSettings(budget,times){
 if(!Number.isFinite(Number(budget))||Number(budget)<=0||!Number.isInteger(Number(budget)))return "預算請輸入大於 0 的整數。";
 if(![4,5].includes(times.length)||times.some(t=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))return "請填寫有效的用餐時間。";
 if(new Set(times).size!==times.length)return "各餐時間不可重複。";
 return "";
}

export function mealTimeOptions(current){
 return [...new Set([...Array.from({length:48},(_,j)=>String(Math.floor(j/2)).padStart(2,"0")+":"+(j%2?"30":"00")),current].filter(Boolean))].sort();
}

export function foodChoiceOptions(intent={}){
 const brands={"麥當勞":["小薯","麥香雞","雞塊","玉米湯"],"星巴克":["拿鐵","美式咖啡","蛋糕"],"摩斯漢堡":["摩斯漢堡","薯條","紅茶"]};
 const categories={"甜點":["蛋糕","布丁","泡芙","冰淇淋"],"飲料":["紅茶","奶茶","咖啡","果汁"],"咖哩":["咖哩飯","咖哩麵"],"早餐":["飯糰","蛋餅","吐司"],"麵":["牛肉麵","拉麵","湯麵"],"飯":["雞肉飯","便當","丼飯"],"火鍋":["火鍋","涮涮鍋"]};
 const popularChoices=[
  "飯糰","蛋餅","吐司","三明治","蘿蔔糕","燒餅油條","漢堡",
  "雞肉便當","排骨便當","咖哩飯","滷肉飯","牛丼","焗烤飯","壽司",
  "牛肉麵","拉麵","乾麵","水餃","鍋貼","義大利麵","火鍋",
  "小薯","雞塊","鹽酥雞","地瓜球","炸雞","蔥油餅","滷味",
  "蛋糕","布丁","泡芙","冰淇淋","豆花","鬆餅","芋圓","水果",
  "紅茶","奶茶","珍珠奶茶","綠茶","拿鐵","美式咖啡","果汁","豆漿"
 ];
 const items=intent.brand?(brands[intent.brand]||[]):(categories[intent.category]||popularChoices);
 return items.map(name=>({label:name,query:intent.brand&&name!==intent.brand?intent.brand+" "+name:name}));
}

export function simulationMenuOptions(shopName,selectedItem=""){
 const examples=/芭樂|水果|果汁/.test(shopName)?["甘草芭樂","切片芭樂","綜合水果"]:
 /麥當勞/.test(shopName)?["小薯","麥香雞","雞塊"]:
 /飲料|茶|咖啡/.test(shopName)?["紅茶","奶茶","拿鐵"]:
 ["招牌餐點","小份餐點","飲品"];
 return [...new Set([selectedItem,...examples].filter(Boolean))];
}
export function menuSearchSuggestions(shopName){
 if(/串燒|燒烤|烤肉/.test(shopName))return ["雞肉串","豬肉串","烤蔬菜","烤飯糰"];
 if(/飲料|茶|咖啡/.test(shopName))return ["紅茶","奶茶","拿鐵","果汁"];
 if(/麵/.test(shopName))return ["牛肉麵","乾麵","湯麵"];
 if(/飯|便當/.test(shopName))return ["雞肉飯","排骨便當","咖哩飯"];
 return ["招牌餐點","小份餐點"];
}
export function verifiedShopChoices(items,shop){
 const valid=(Array.isArray(items)?items:[]).filter(i=>i&&i.shopCode===shop.code&&i.channel===shop.channel&&
  i.available===true&&typeof i.name==="string"&&i.name.trim()&&Number.isFinite(i.price)&&i.price>0);
 const unique=[...new Map(valid.map(i=>[i.name,i])).values()];
 const comparable=unique.length>0&&unique.every(i=>Number.isFinite(i.orderCount)&&i.orderCount>=0&&
  i.period&&i.metricSource&&i.period===unique[0].period&&i.metricSource===unique[0].metricSource);
 return {items:unique.sort((a,b)=>comparable?b.orderCount-a.orderCount:a.price-b.price).slice(0,3),
  basis:comparable?"平台銷量":"品項價格由低至高"};
}
export function platformShopLink(shop){
 try{
  const url=new URL(shop.url);
  const hosts=shop.channel==="foodpanda"?["foodpanda.com.tw","www.foodpanda.com.tw"]:
   shop.channel==="Uber Eats"?["ubereats.com","www.ubereats.com"]:[];
  if(url.protocol==="https:"&&hosts.includes(url.hostname))return url.href;
 }catch{}
 return shop.channel==="Uber Eats"?"https://www.ubereats.com/tw":"https://www.foodpanda.com.tw/";
}
export function publicReferenceChoices(items){
 return (Array.isArray(items)?items:[]).filter(i=>i&&typeof i.name==="string"&&
  Number.isFinite(i.price)&&i.price>0&&typeof i.source==="string"&&i.source.startsWith("https://")).slice(0,3);
}
export function estimateMealCost(item,quantity=1,modelEstimate=null){
 const q=Number.isInteger(Number(quantity))&&Number(quantity)>0?Math.min(Number(quantity),20):1;
 let low=80,high=160,fee=40;
 if(/飲料|紅茶|奶茶|咖啡|果汁|豆漿/.test(item)){low=30;high=80;}
 else if(/壽司|海鮮|刺身|海鮮丼|生魚/.test(item)){low=180;high=350;}
 else if(/蛋餅|飯糰|吐司|早餐|點心/.test(item)){low=40;high=100;}
 else if(/便當|咖哩|丼飯|拉麵|飯|麵/.test(item)){low=100;high=200;}
 if(modelEstimate){
  const {unitLow,unitHigh,deliveryFee}=modelEstimate;
  if([unitLow,unitHigh,deliveryFee].every(Number.isFinite)&&unitLow>0&&unitHigh>=unitLow&&unitHigh<=3000&&deliveryFee>=0&&deliveryFee<=500){
   low=unitLow;high=unitHigh;fee=deliveryFee;
  }
 }
 return {unitLow:low,unitHigh:high,deliveryFee:fee,totalLow:low*q+fee,totalHigh:high*q+fee};
}
export function mealCostBreakdown(item,quantity=1,modelEstimate=null,unitPrice=null){
 const q=Number.isInteger(Number(quantity))&&Number(quantity)>0?Math.min(Number(quantity),20):1;
 const base=estimateMealCost(item,q,modelEstimate);
 const cost=Number.isFinite(unitPrice)&&unitPrice>0
  ?{unitLow:unitPrice,unitHigh:unitPrice,deliveryFee:base.deliveryFee,
    totalLow:unitPrice*q+base.deliveryFee,totalHigh:unitPrice*q+base.deliveryFee}:base;
 return {...cost,quantity:q,subtotalLow:cost.unitLow*q,subtotalHigh:cost.unitHigh*q};
}
export function demoOrderCommand(text){
 const quantity=text.match(/(?:改成|改為|改|數量(?:改成|為)?|要)\s*([一二兩三四五六七八九十\d]+)\s*(?:份|個|碗|杯)/);
 if(quantity){
  const words={"一":1,"二":2,"兩":2,"三":3,"四":4,"五":5,"六":6,"七":7,"八":8,"九":9,"十":10};
  const n=words[quantity[1]]??Number(quantity[1]);
  return Number.isInteger(n)&&n>=1&&n<=20?{type:"quantity",quantity:n}:{type:"invalid"};
 }
 if(/不要|取消|停止|先不要/.test(text))return {type:"cancel"};
 if(/^(確認|確定|確認送出|確定送出|確認下單|確定下單|送出|送出訂單|好，送出)[！!。\s]*$/.test(text.trim()))return {type:"confirm"};
 return null;
}
export function addDemoFeedback(prefs,order,satisfied){
 const penalties={...(prefs.demoPenalties||{})};
 if(!satisfied){
  for(const key of [order.shop,order.item,order.category].filter(Boolean))
   penalties[key]=(penalties[key]||0)+1;
 }
 return penalties;
}
export function feedbackPenalty(penalties={},values=[]){
 return [...new Set(values.filter(Boolean))].reduce((sum,key)=>sum+(penalties[key]||0),0);
}

export function formatDeliveryAddress(address,floor=""){
 const base=String(address||"").trim(),detail=String(floor||"").trim();
 return [base,detail&&!base.includes(detail)?detail:""].filter(Boolean).join(" ");
}
