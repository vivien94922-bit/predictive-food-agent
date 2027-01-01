import {createApp} from "../server.mjs";
const port=Number(process.env.PORT||3000);
const app=createApp({demoMode:true});
app.listen(port,"127.0.0.1",()=>console.log("離線展示（全為模擬資料） http://127.0.0.1:"+port));
