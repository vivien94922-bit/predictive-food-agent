export function intentOf(text){
 const budget=text.match(/(?:預算|不超過|上限)\s*(\d{2,4})/)||text.match(/(\d{2,4})\s*元/);
 const categories=[
  ["飲料",/紅茶|綠茶|拿鐵|咖啡|奶茶|飲料|波霸|茶飲/],
  ["早餐",/早餐|蛋餅|飯糰|吐司/],
  ["火鍋",/火鍋|涮涮鍋/],
  ["麵",/拉麵|牛肉麵|麵食|麵/],
  ["飯",/便當|丼飯|雞肉飯|飯/]
 ];
 const category=categories.find(([,re])=>re.test(text))?.[0]||"";
 const brand=["麥當勞","摩斯漢堡","星巴克","清心福全","五十嵐","迷客夏","可不可","得正","龜記","八方雲集","爭鮮"].find(b=>text.includes(b))||"";
 return {category,brand,budget:budget?Number(budget[1]):null};
}
const categoryTerms={"飲料":["飲料","茶","咖啡","甜品","果汁","手搖"],"早餐":["早餐","早午餐","漢堡","三明治"],"火鍋":["火鍋","鍋物"],"麵":["麵","中式","日式","拉麵"],"飯":["飯","便當","中式","日式"]};
export function rankNearby(shops,intent,budget=200,records=[]){
 const terms=categoryTerms[intent.category]||[];
 return shops.filter(s=>s.isDeliveryAvailable&&!s.isTemporaryClosed)
 .filter(s=>!intent.brand||s.name.includes(intent.brand))
 .filter(s=>!terms.length||terms.some(t=>[s.name,...s.cuisines].join(" ").includes(t)))
 .filter(s=>s.minOrderAmount==null||s.minOrderAmount+(s.deliveryFee||0)<=budget)
 .map(s=>({shop:s,score:(s.rating??0)*2-(s.distanceKm??10)*1.5-(s.deliveryFee??30)/25 + records.filter(r=>r.shop===s.name&&r.feedback).reduce((n,r)=>n+(r.feedback.rating<=2?-3:1),0)}))
 .sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.shop);
}
export function makeRequest(draft,confirmed){
 if(!confirmed||!draft.shop||!draft.item||!draft.address||!draft.payment||!Number.isFinite(draft.total)||draft.total<=0)throw Error("請完成確認資料");
 return {...draft,status:"待執行",submitted:false};
}
export function learnFeedback(record,feedback){
 return {...record,feedback:{...feedback},preference:feedback.again==="否"||feedback.rating<=2?"降低此品項推薦":"保留正向偏好"};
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
