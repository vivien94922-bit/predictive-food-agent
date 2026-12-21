import {chromium} from "playwright";
import {createApp} from "../server.mjs";

// Local browser test. All menu data is explicitly simulated.
const server=createApp();
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({geolocation:{latitude:24.95,longitude:121.24},permissions:["geolocation"]});
 const page=await context.newPage();
 await page.addInitScript(()=>localStorage.setItem("pfa-agent",JSON.stringify({
  active:true,setupComplete:true,times:["08:30","12:00","18:00","22:00","15:00"],budget:200,hard:[],records:[],closed:{}
 })));
 await page.route("**/*",async route=>{
  const url=new URL(route.request().url());
  if(url.hostname!=="127.0.0.1")return route.abort();
  if(url.pathname==="/api/shops")return route.fulfill({json:{shops:[{
   name:"測試早餐店",code:"test",channel:"foodpanda",isDeliveryAvailable:true,cuisines:["早餐"],distanceKm:1
  }],sources:{foodpanda:"connected"}}});
  if(["/api/menu/search","/api/agent/plan"].includes(url.pathname))
   return route.fulfill({json:{status:"not_configured",items:[],sourceStatus:"not_configured",candidates:[]}});
  if(url.pathname==="/api/public-menu")return route.fulfill({json:{status:"found",
   items:[{name:"測試蛋餅",price:50,source:"https://example.com/menu"}]}});
  return route.continue();
 });
 await page.goto("http://127.0.0.1:"+server.address().port);
 await page.locator("#input").fill("推薦");
 await page.locator("#compose button[type=submit]").click();
 await page.getByRole("button",{name:"選這家"}).first().click();
 await page.getByRole("heading",{name:/選擇餐點/}).waitFor();
 await page.locator("dialog select").first().selectOption({label:"測試蛋餅 · NT$ 50"});
 console.log("餐點視窗與公開參考選項測試通過");
}finally{await browser.close();await new Promise(r=>server.close(r));}
