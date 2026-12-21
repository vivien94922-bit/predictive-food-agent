import {chromium} from "playwright";
import {createServer} from "node:http";

// A self-hosted fixture only. No external food platform is opened.
export async function inspectTestRestaurant(){
 const server=createServer((req,res)=>{
  res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});
  res.end('<h1>測試餐廳</h1><p>測試資料</p><article data-item="咖哩飯" data-price="120">咖哩飯 NT$120</article>');
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage();
  await page.goto("http://127.0.0.1:"+server.address().port,{timeout:10000});
  return await page.locator("[data-item]").evaluateAll(nodes=>nodes.map(n=>({
   name:n.dataset.item,price:Number(n.dataset.price),testData:true
  })));
 }finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
 }
}
