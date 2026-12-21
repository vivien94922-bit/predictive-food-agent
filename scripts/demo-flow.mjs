import {EventEmitter} from "node:events";
import {intentOf,rankNearby,makeRequest,learnFeedback} from "../agent-logic.mjs";
const bus=new EventEmitter();
const state={prefs:{hard:[],disliked:[],liked:[]},records:[],orders:[]};
const shops=[
 {name:"測試咖哩店",cuisines:["咖哩"],isDeliveryAvailable:true,
  distanceKm:0.8,rating:4.8,deliveryFee:20},
 {name:"測試咖哩二店",cuisines:["咖哩"],isDeliveryAvailable:true,
  distanceKm:1.0,rating:4.7,deliveryFee:20},
 {name:"測試飲料店",cuisines:["飲料"],isDeliveryAvailable:true,
  distanceKm:0.4,rating:4.9,deliveryFee:10}
];
bus.on("meal.reminder",()=>console.log("助理：想吃些甚麼嗎？"));
bus.on("order.updated",order=>{
 console.log("訂單狀態",order.status,order.mode);
});
function alarm(now,nearMeal,confirmedEaten){
 if(nearMeal&&!confirmedEaten)bus.emit("meal.reminder",{at:now});
}
function dialogue(text){return intentOf(text);}
function decision(intent){return rankNearby(shops,intent,intent.budget||200,state.records,state.prefs);}
function execute(draft,confirmed){
 const order={...makeRequest(draft,confirmed),id:"TEST-1",mode:"simulation"};
 state.orders.push(order);bus.emit("order.updated",order);return order;
}
function advance(order,status){
 const chain=["待執行","模擬商家接單","模擬外送中","模擬已送達"];
 if(chain.indexOf(status)!==chain.indexOf(order.status)+1)throw Error("非法狀態");
 order.status=status;bus.emit("order.updated",order);
}
function learn(order,feedback){
 const record=learnFeedback(order,feedback);
 state.records.push(record);
 bus.emit("preferences.updated",{records:state.records});
}
alarm(new Date().toISOString(),true,false);
const intent=dialogue("想吃咖哩，預算200元");
const picks=decision(intent);console.log("候選",picks.map(s=>s.name));
if(!picks.length)throw Error("沒有候選");
// true 代表展示時使用者已明確確認，不可在正式流程自動傳入。
const order=execute({shop:picks[0].name,item:"咖哩飯",
 address:"測試地址",payment:"測試付款",total:180},true);
advance(order,"模擬商家接單");advance(order,"模擬外送中");
advance(order,"模擬已送達");
learn(order,{rating:2,detail:"太甜",again:"否"});
console.log("回饋後候選",decision(intent).map(s=>s.name));
