// F: explicit, fictional fixture for offline demo; no live providers, addresses or payments.
import {selectMenuItems} from "../menu-service.mjs";
export const demoContext={lat:24.95,lon:121.24,address:"示範地址（非真實配送）",weather:"示範天氣・晴"};
const restaurants=[
 {name:"示範咖哩甲店",code:"demo-a",channel:"foodpanda",cuisines:["咖哩","飯"],rating:4.8,distanceKm:0.5},
 {name:"示範咖哩乙店",code:"demo-b",channel:"Uber Eats",cuisines:["咖哩","飯"],rating:4.7,distanceKm:0.8},
 {name:"示範早餐店",code:"demo-c",channel:"foodpanda",cuisines:["早餐","飲料"],rating:4.5,distanceKm:1}
];
export const demoShops=restaurants.map(shop=>({...shop,isDeliveryAvailable:true,isTemporaryClosed:false,deliveryFee:30,minOrderAmount:50,dataSource:"test",dataSourceLabel:"測試資料"}));
const rows=[
 [0,"蔬菜咖哩飯",["咖哩","飯","素食"],["馬鈴薯","白飯"],[]],
 [1,"雞肉咖哩飯",["咖哩","飯"],["雞肉","白飯"],[]],
 [2,"原味蛋餅",["早餐"],["蛋","麵粉"],["蛋","小麥"]],
 [2,"紅茶",["飲料"],["紅茶"],[]]
];
export const demoMenu=rows.map(([i,name,tags,ingredients,allergens])=>({
 name,shop:demoShops[i].name,shopCode:demoShops[i].code,channel:demoShops[i].channel,
 price:50,distanceKm:demoShops[i].distanceKm,tags,ingredients,allergens,available:true,dataSource:"test"
}));
export function searchDemoMenu(options={}){
 const scoped=demoMenu.filter(x=>(!options.channel||x.channel===options.channel)&&(!options.shopCode||x.shopCode===options.shopCode));
 const items=selectMenuItems(scoped,{...options,query:options.shopCode?"":options.query||"",popular:false});
 return {status:"connected",items,dataSource:"test",isTestData:true,menuStatus:items.length?"ok":"no_match"};
}
