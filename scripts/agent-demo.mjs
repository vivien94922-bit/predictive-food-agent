import {runAgent} from "../src/agent.mjs";
import {recordFeedback} from "../src/learning.mjs";
import {inspectTestRestaurant} from "../src/browser-agent.mjs";

const rows=await inspectTestRestaurant();
const items=rows.map(row=>({...row,shop:"測試餐廳",shopCode:"test",channel:"foodpanda",
 available:true,distanceKm:1,ingredients:[],allergens:[]}));
const result=await runAgent({text:"想吃咖哩，預算 200 元",search:async()=>items,
 details:{quantity:1,address:"測試地址",payment:"測試付款"}});
console.log(JSON.stringify({mode:"測試資料，未送單",...result,
 profile:recordFeedback({},"咖哩飯",{rating:2,detail:"太辣"})},null,2));
