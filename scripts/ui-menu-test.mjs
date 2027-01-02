import {chromium} from "playwright";
import {createApp} from "../server.mjs";

// Local browser test. All menu data is explicitly simulated.
const server=createApp();
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
 browser=await chromium.launch({headless:true});
 const context=await browser.newContext({geolocation:{latitude:24.95,longitude:121.24},permissions:["geolocation"]});
 const page=await context.newPage();
 let publicFound=true,priorityScenario=false,dessertScenario=0,googleFailure=false,platformQuery="";
 await page.addInitScript(()=>localStorage.setItem("pfa-agent",JSON.stringify({
  active:true,setupComplete:true,times:["08:30","12:00","18:00","22:00","15:00"],budget:200,hard:[],records:[],closed:{}
 })));
 await context.route("**/*",async route=>{
  const url=new URL(route.request().url());
  if(url.hostname!=="127.0.0.1")return route.abort();
  if(url.pathname==="/api/shops/search"){
   platformQuery=url.searchParams.get("query");
   return route.fulfill({json:platformQuery==="雞蛋糕"&&dessertScenario===3
    ?{status:"connected",shops:[{name:"小莫",code:"p1",channel:"foodpanda",isDeliveryAvailable:true,
      cuisines:["甜點"],distanceKm:0.5}]}
    :{status:"unavailable",shops:[]}});
  }
  if(url.pathname==="/api/shops")return route.fulfill({json:{shops:dessertScenario?[
   {name:"貓芭芭甘草芭樂",code:"fruit",channel:"foodpanda",isDeliveryAvailable:true,cuisines:["甜點","水果/果汁"],distanceKm:0.215},
   {name:"熊豆花",code:"tofu",channel:"foodpanda",isDeliveryAvailable:true,cuisines:["甜點","豆花"],distanceKm:0.336},
   {name:"甜緣冰品豆花店",code:"ice",channel:"foodpanda",isDeliveryAvailable:true,cuisines:["甜點","豆花"],distanceKm:0.413},
   ...(dessertScenario===2?[{name:"爆漿雞蛋糕",code:"cake",channel:"foodpanda",isDeliveryAvailable:true,cuisines:["甜點"],distanceKm:1}]:[])
  ]:priorityScenario?[
   {name:"Amber 可麗餅",code:"sweet",channel:"foodpanda",isDeliveryAvailable:true,cuisines:["甜點"],distanceKm:0.05},
   {name:"酸辣粉",code:"noodle",channel:"foodpanda",isDeliveryAvailable:true,cuisines:["麵食"],distanceKm:0.08},
   {name:"正忠排骨飯",code:"pork",channel:"foodpanda",isDeliveryAvailable:true,cuisines:["飯盒供應商"],distanceKm:1},
   {name:"灶腳排骨",code:"pork2",channel:"foodpanda",isDeliveryAvailable:true,cuisines:["台灣菜"],distanceKm:0.5},
   {name:"恣翔便當",code:"bento",channel:"foodpanda",isDeliveryAvailable:true,cuisines:["便當"],distanceKm:0.2}
  ]:[
   {name:"測試早餐店",code:"test",channel:"foodpanda",isDeliveryAvailable:true,cuisines:["早餐"],distanceKm:1},
   {name:"測試飲料店",code:"drink",channel:"foodpanda",isDeliveryAvailable:true,cuisines:["飲料"],distanceKm:2},
   {name:"測試焗烤店",code:"bake",channel:"foodpanda",isDeliveryAvailable:true,cuisines:["焗烤"],distanceKm:3}
  ],sources:{foodpanda:"connected"}}});
  if(url.pathname==="/api/agent/plan"){
   const text=route.request().postDataJSON()?.text||"";
   const shop=text.includes("飲料")?["測試飲料店","drink","紅茶"]:text.includes("焗烤")?["測試焗烤店","bake","焗烤飯"]:null;
   if(shop)return route.fulfill({json:{sourceStatus:"connected",candidates:[{
    shop:shop[0],shopCode:shop[1],name:shop[2],channel:"foodpanda",price:50,distanceKm:2
   }]}});
   return route.fulfill({json:{sourceStatus:"not_configured",candidates:[]}});
  }
  if(["/api/menu/search","/api/agent/plan"].includes(url.pathname))
   return route.fulfill({json:{status:"not_configured",items:[],sourceStatus:"not_configured",candidates:[]}});
  if(url.pathname==="/api/public-menu"){
   const item=route.request().postDataJSON()?.item;
   if(item==="海鮮丼")return route.fulfill({json:{status:"found",items:[{name:item,price:160,source:"https://example.com/seafood"}]}});
   return route.fulfill({json:publicFound?{status:"found",
    items:[{name:"測試蛋餅",price:50,source:"https://example.com/menu"}]}:{status:"no_results",items:[]}});
  }
  if(url.pathname.startsWith("/api/muse-")&&url.pathname.endsWith("/config"))return route.fulfill({json:{enabled:false}});
  if(url.pathname==="/api/chat")return route.fulfill({json:{status:"not_configured"}});
  if(url.pathname==="/api/places")return route.fulfill({json:{status:"ok",items:priorityScenario&&!dessertScenario?[{
   name:"食鼎香排骨",address:"中壢區中華路",distanceKm:1.2,url:"https://www.openstreetmap.org/node/123"
  }]:[]}});
  if(url.pathname==="/api/google-places"&&url.searchParams.get("query")==="冰淇淋")return route.fulfill({json:googleFailure?{status:"key_restricted",items:[]}:{status:"ok",items:[{
   name:"天下奇冰中原創始店",address:"桃園市中壢區",distanceKm:0.35,openNow:true,delivery:true,matchBasis:"place_type",attributions:[]
  }]}});
  if(url.pathname==="/api/google-places"&&url.searchParams.get("query")==="草莓蛋糕")return route.fulfill({json:{status:"ok",items:[{
   name:"阿明小吃",address:"中壢區",distanceKm:0.5,matchBasis:"search_result",attributions:[]
  }]}});
  if(url.pathname==="/api/google-places")return route.fulfill({json:{status:"ok",items:dessertScenario===1?[{
   name:"光禾雞蛋糕",address:"桃園市中壢區",distanceKm:0.8,openNow:true,delivery:false,takeout:true,
   url:"https://maps.google.com/?cid=123",attributions:[]
  }]:[]}});
  if(url.pathname==="/api/ai/status")return route.fulfill({json:{status:"not_configured"}});
  if(url.pathname==="/api/order/companion")return route.fulfill({json:{reply:null}});
  if(url.pathname==="/api/estimate")return route.fulfill({json:{estimate:null}});
  return route.continue();
 });
 await page.goto("http://127.0.0.1:"+server.address().port);
 await page.getByRole("heading",{name:"今天想吃什麼？"}).waitFor();
 if(process.env.WORKSPACE_SCREENSHOT)await page.screenshot({path:process.env.WORKSPACE_SCREENSHOT});
 const mobile=await context.newPage();
 await mobile.setViewportSize({width:390,height:844});
 await mobile.goto("http://127.0.0.1:"+server.address().port);
 await mobile.locator("#workspace-tools-menu > summary").waitFor();
 await mobile.locator("#workspace-tools-menu > summary").click();
 await mobile.locator("details.connection-status").filter({has:mobile.locator("summary",{hasText:"連線狀態"})}).waitFor();
 await mobile.locator('[data-nav="nearby"]').click();
 if(!await mobile.locator("#food-picker").evaluate(el=>el.open))throw Error("手機附近店家導覽未開啟");
 if(await mobile.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error("手機介面出現水平溢位");
 await mobile.close();
 await page.locator('[data-nav="settings"]').click();
 await page.locator("dialog[open]").waitFor();
 await page.locator("dialog[open]").getByRole("button",{name:"取消"}).click();
 await page.locator("#context").filter({hasText:"Foodpanda 已連線"}).waitFor();
 const connection=page.locator("details.connection-status").filter({has:page.locator("summary",{hasText:"連線狀態"})});
 if(await connection.getAttribute("open")!==null)throw Error("連線狀態預設應收合");
 await connection.locator("summary").click();
 await connection.getByRole("button",{name:"重試 Gemini 連線"}).waitFor();
 await connection.locator("summary").click();
 await page.locator("#input").fill("推薦");
 await page.locator("#compose button[type=submit]").click();
 await page.getByRole("button",{name:"選這家"}).first().click();
 await page.getByRole("heading",{name:/選擇餐點/}).waitFor();
 await page.locator("dialog select").first().selectOption({label:"測試蛋餅 · NT$ 50"});
 await page.locator("dialog select").nth(1).selectOption("現金");
 await page.getByLabel("本次外送地址", {exact:false}).fill("測試地址");
 await page.locator("dialog[open] button[type=submit]").click();
 await page.locator("#input").fill("我要改兩份，改好後送出");
 await page.locator("#compose button[type=submit]").click();
 await page.getByText(/已改為 2 份/).waitFor();
 await page.getByRole("button",{name:"確認模擬送出"}).click();
 const progress=page.locator(".order-progress");
 await progress.locator('[aria-current="step"]').getByText("店家接單／製作").waitFor({timeout:15000});
 await progress.locator('[aria-current="step"]').getByText("外送中").waitFor({timeout:15000});
 await page.getByRole("button",{name:"吃完再評分"}).waitFor({timeout:20000});
 await progress.locator('[aria-current="step"]').getByText("已送達").waitFor();
 if(await progress.count()!==1||await progress.locator("svg").count()!==4)throw Error("進度圖示應在同一張卡片更新");
 if(await page.locator("dialog[open]").count())throw Error("送達後不應跳出回饋視窗");
 await page.getByRole("button",{name:"吃完再評分"}).click();
 await page.getByRole("heading",{name:"餐點美味評分"}).waitFor();
 await page.getByRole("button",{name:"稍後再說"}).click();
 if(await page.getByRole("radio",{name:"2 顆星"}).count())throw Error("稍後評分應收合");
 await page.getByRole("button",{name:"吃完再評分"}).click();
 if(await page.getByRole("button",{name:"下一步"}).isEnabled())throw Error("未評分不可繼續");
 await page.getByRole("radio",{name:"2 顆星"}).check();
 await page.getByRole("button",{name:"下一步"}).click();
 await page.getByLabel("寶寶，有什麼需要改善的嗎？").fill("口味太鹹");
 await page.getByRole("button",{name:"送出回饋"}).click();
 const feedback=await page.evaluate(()=>JSON.parse(localStorage.getItem("pfa-agent")).records[0].feedback);
 if(feedback.rating!==2||feedback.detail!=="口味太鹹")throw Error("回饋未正確儲存");
 const weights=await page.evaluate(()=>JSON.parse(localStorage.getItem("pfa-agent")).shopPreferences);
 if(weights[JSON.stringify(["foodpanda","測試早餐店"])]?.sum!==2)throw Error("店家權重未儲存");
 const penalties=await page.evaluate(()=>JSON.parse(localStorage.getItem("pfa-agent")).demoPenalties);
 const profile=await page.evaluate(()=>JSON.parse(localStorage.getItem("pfa-agent")).learningProfile);
 if(profile?.weights?.["測試蛋餅"]!==-2)throw Error("E 模組未記錄回饋");
 if(!penalties?.["測試早餐店"])throw Error("未記錄負面回饋");
 publicFound=false;
 await page.getByRole("button",{name:"選這家"}).first().click();
 await page.getByLabel("想吃的品項").fill("海鮮丼");
 await page.getByRole("button",{name:"海鮮丼 · NT$ 160"}).click();
 const breakdown=page.getByRole("status").filter({hasText:"費用明細"});
 await breakdown.getByText("公開參考單價",{exact:true}).waitFor();
 await page.getByLabel("數量 1–20").fill("2");
 await breakdown.getByText("NT$ 320",{exact:true}).waitFor();
 await breakdown.getByText("預估外送費",{exact:true}).waitFor();
 await breakdown.getByText("預估總額",{exact:true}).waitFor();
 if(await page.getByRole("link",{name:"查看選擇品項的來源"}).getAttribute("href")!=="https://example.com/seafood")
  throw Error("公開價格來源未保留");
 await breakdown.getByText("外送費為估算",{exact:false}).waitFor();
 if(await page.getByLabel(/平台顯示的品項價格/).count())throw Error("不應要求輸入價格");
 await page.locator("dialog[open]").getByRole("button",{name:"取消"}).click();
 const send=async text=>{
  await page.locator("#input").fill(text);await page.locator("#compose button[type=submit]").click();
 };
 await send("想喝飲料");
 await page.locator("#food-options").getByRole("button",{name:/紅茶.*測試飲料店/}).waitFor();
 await page.locator("#food-options").getByRole("button",{name:/紅茶.*測試飲料店/}).click();
 await page.locator("dialog[open]").getByRole("button",{name:"取消"}).click();
 await page.locator("#food-options").getByRole("button",{name:"推薦附近三間店"}).click();
 await page.locator("#food-options").getByRole("button",{name:/測試早餐店/}).waitFor();
 await page.locator("#food-options").getByRole("button",{name:/測試飲料店/}).waitFor();
 await page.locator("#food-options").getByRole("button",{name:/測試焗烤店/}).waitFor();
 await send("我想吃焗烤");
 await page.locator("#food-options").getByRole("button",{name:/焗烤飯.*測試焗烤店/}).waitFor();
 if(await page.locator("#food-options").getByRole("button",{name:/測試飲料店/}).count())throw Error("限縮焗烤後不應顯示飲料店");
 priorityScenario=true;
 await page.reload();
 await page.locator("#context").filter({hasText:"Foodpanda 已連線"}).waitFor();
 await send("我想吃排骨飯");
 await page.locator("article.option").filter({hasText:"正忠排骨飯"}).waitFor();
 await page.locator("article.option").filter({hasText:"灶腳排骨"}).waitFor();
 if(await page.locator("article.option").count()!==2)throw Error("排骨飯不應推薦甜點、麵店或未確認的便當店");
 const mapLink=await page.getByRole("link",{name:"在 Google 地圖搜尋「排骨飯」"}).getAttribute("href");
 if(!new URL(mapLink).searchParams.get("query").includes("排骨飯"))throw Error("地圖搜尋未保留需求");
 await page.getByText("其他附近店家 · OpenStreetMap").waitFor();
 await page.getByText(/食鼎香排骨 · 1.2 km/).waitFor();
 await page.getByText("地圖店家資料，營業時間、品項與外送服務需另行確認。").waitFor();
 dessertScenario=1;await page.reload();
 await page.locator("#context").filter({hasText:"Foodpanda 已連線"}).waitFor();
 await send("我想吃雞蛋糕");
 await page.getByText(/附近尚未找到符合「雞蛋糕」/).waitFor();
 if(await page.locator("article.option").count())throw Error("沒有雞蛋糕時不可推薦其他甜點");
 await page.getByRole("link",{name:"在 Google 地圖搜尋「雞蛋糕」"}).waitFor();
 await page.getByText(/光禾雞蛋糕 · 桃園市中壢區.*未提供外送/).waitFor();
 await page.getByRole("link",{name:"查看 Google Maps"}).waitFor();
 dessertScenario=2;await page.reload();
 await page.locator("#context").filter({hasText:"Foodpanda 已連線"}).waitFor();
 await send("我想吃雞蛋糕");
 await page.locator("article.option").filter({hasText:"爆漿雞蛋糕"}).waitFor();
 if(await page.locator("article.option").count()!==1)throw Error("只應顯示符合雞蛋糕的店家");
 dessertScenario=3;
 await send("我想吃雞蛋糕");
 await page.locator("article.option").filter({hasText:"小莫"}).waitFor();
 const foodLink=await page.getByRole("link",{name:"在 Foodpanda 搜尋「雞蛋糕」"}).last().getAttribute("href");
 if(platformQuery!=="雞蛋糕"||new URL(foodLink).searchParams.get("query")!=="雞蛋糕")
  throw Error("Foodpanda 搜尋必須保留餐點需求");
 await send("我想吃冰淇淋");
 await page.locator(".google-places").getByText(/天下奇冰中原創始店.*店家類型符合/).waitFor();
 googleFailure=true;await send("我想吃冰淇淋");
 await page.getByText("Google 拒絕此金鑰的伺服器請求，請檢查金鑰限制。").waitFor();
 await send("我想吃草莓蛋糕");
 await page.locator(".google-places").getByText(/阿明小吃.*是否販售此品項尚未確認/).waitFor();
 const corrupt=await context.newPage();
 await corrupt.addInitScript(()=>localStorage.setItem("pfa-agent","{broken"));
 await corrupt.goto("http://127.0.0.1:"+server.address().port);
 await corrupt.locator("dialog[open]").first().waitFor();
 await corrupt.close();
 console.log("選餐、修改數量、模擬追蹤、回饋與損毀設定復原測試通過");
}finally{await browser?.close();await new Promise(r=>server.close(r));}
