import {chromium} from "playwright";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createApp} from "../server.mjs";
const directory=await mkdtemp(join(tmpdir(),"food-ui-sync-"));
process.env.SYNC_DATA_DIR=directory;delete process.env.DATABASE_URL;
const server=createApp();await new Promise(r=>server.listen(0,"127.0.0.1",r));
const base="http://127.0.0.1:"+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});
 const open=async budget=>{
  const context=await browser.newContext({geolocation:{latitude:24.95,longitude:121.24},permissions:["geolocation"]});
  await context.addInitScript(b=>{if(!localStorage.getItem("pfa-agent"))localStorage.setItem("pfa-agent",JSON.stringify({setupComplete:true,budget:b,active:false,times:["08:30","12:00","18:00","22:00","15:00"]}));},budget);
  await context.route("**/*",route=>new URL(route.request().url()).hostname==="127.0.0.1"?route.continue():route.abort());
  const page=await context.newPage();page.on("dialog",d=>d.accept());await page.goto(base);return page;
 };
 const a=await open(175);
 await a.locator("#input").fill("你好");await a.locator("#compose button[type=submit]").click();
 const panel=a.locator("#workspace-tools details").filter({has:a.locator("summary",{hasText:"跨瀏覽器同步"})});
 await panel.locator("summary").click();await panel.getByRole("button",{name:"建立同步碼"}).click();
 await panel.getByRole("button",{name:"顯示同步碼"}).click();
 const code=await a.getByLabel("私人同步碼").inputValue();if(!/^[a-f0-9]{64}$/.test(code))throw Error("同步碼格式錯誤");
 const b=await open(200);
 await b.locator("summary",{hasText:"跨瀏覽器同步"}).click();await b.getByLabel("同步碼",{exact:true}).fill(code);
 await Promise.all([b.waitForEvent("load"),b.getByRole("button",{name:"連結現有同步碼"}).click()]);
 await b.locator(".bubble.mine",{hasText:"你好"}).waitFor();
 if(await b.evaluate(()=>JSON.parse(localStorage.getItem("pfa-agent")).budget)!==175)throw Error("飲食設定未同步");
 await a.locator("#input").fill("晚安");await a.locator("#compose button[type=submit]").click();
 await a.waitForFunction(()=>JSON.parse(localStorage.getItem("pfa-agent-sync"))?.dirty===false);
 await b.reload();await b.locator(".bubble.mine",{hasText:"晚安"}).waitFor();
 console.log("跨瀏覽器聊天與設定同步測試通過");
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(directory,{recursive:true,force:true});}
