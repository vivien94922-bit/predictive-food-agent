import fs from "node:fs";
import zlib from "node:zlib";
const fontFile=fs.readFileSync("C:/Windows/Fonts/msjh.ttc");
const u16=(b,o)=>b.readUInt16BE(o),i16=(b,o)=>b.readInt16BE(o),u32=(b,o)=>b.readUInt32BE(o);
const base=fontFile.toString("ascii",0,4)==="ttcf"?u32(fontFile,12):0;
const count=u16(fontFile,base+4),tables=new Map();
for(let i=0;i<count;i++){const p=base+12+16*i,tag=fontFile.toString("ascii",p,p+4);tables.set(tag,Buffer.from(fontFile.subarray(u32(fontFile,p+8),u32(fontFile,p+8)+u32(fontFile,p+12))));}
const cmap=tables.get("cmap");let cm;
for(let i=0;i<u16(cmap,2);i++){const p=4+i*8,off=u32(cmap,p+4);if(u16(cmap,off)===4&&(u16(cmap,p)===3||!cm))cm=off;}
if(cm==null)throw Error("Missing Unicode cmap");
function glyph(c){
 const n=u16(cmap,cm+6)/2,end=cm+14,start=end+2*n+2,delta=start+2*n,range=delta+2*n;
 for(let i=0;i<n;i++){if(c>u16(cmap,end+2*i)||c<u16(cmap,start+2*i))continue;
  const d=i16(cmap,delta+2*i),r=u16(cmap,range+2*i);
  if(!r)return (c+d)&65535;
  const p=range+2*i+r+2*(c-u16(cmap,start+2*i));
  const g=p+2<=cmap.length?u16(cmap,p):0;return g?(g+d)&65535:0;
 }return 0;
}
const units=u16(tables.get("head"),18),hmtx=tables.get("hmtx"),metrics=u16(tables.get("hhea"),34);
const width=c=>Math.round(u16(hmtx,4*Math.min(glyph(c),metrics-1))*1000/units);
const align=n=>(n+3)&~3;
function checksum(b){let s=0;for(let i=0;i<b.length;i+=4){let v=0;for(let j=0;j<4;j++)v=(v*256+(b[i+j]||0))>>>0;s=(s+v)>>>0;}return s;}
const entries=[...tables].sort(([a],[b])=>a.localeCompare(b));
tables.get("head").writeUInt32BE(0,8);
let offset=12+16*entries.length,headOffset=0;
const sf=Buffer.alloc(offset+entries.reduce((s,[,b])=>s+align(b.length),0));
sf.writeUInt32BE(0x10000,0);sf.writeUInt16BE(entries.length,4);
const power=2**Math.floor(Math.log2(entries.length));sf.writeUInt16BE(power*16,6);sf.writeUInt16BE(Math.log2(power),8);sf.writeUInt16BE(entries.length*16-power*16,10);
entries.forEach(([tag,b],i)=>{const p=12+16*i;sf.write(tag,p,4,"ascii");sf.writeUInt32BE(checksum(b),p+4);sf.writeUInt32BE(offset,p+8);sf.writeUInt32BE(b.length,p+12);b.copy(sf,offset);if(tag==="head")headOffset=offset;offset+=align(b.length);});
sf.writeUInt32BE((0xB1B0AFBA-checksum(sf))>>>0,headOffset+8);
const objects=[null];const add=v=>(objects.push(Buffer.isBuffer(v)?v:Buffer.from(v,"binary")),objects.length-1);
function stream(data,extra=""){const zip=zlib.deflateSync(Buffer.isBuffer(data)?data:Buffer.from(data));return add(Buffer.concat([Buffer.from("<< /Length "+zip.length+" /Filter /FlateDecode "+extra+" >>\nstream\n"),zip,Buffer.from("\nendstream")]));}
const catalog=add(""),pages=add(""),type0=add(""),cid=add(""),desc=add("");
const ff=stream(sf,"/Length1 "+sf.length);
const map=Buffer.alloc(131072);for(let c=0;c<65536;c++)map.writeUInt16BE(glyph(c),2*c);
const gid=stream(map);
const unicode=stream("/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /IdentityUCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n1 beginbfrange\n<0000> <FFFF> <0000>\nendbfrange\nendcmap\nCMapName currentdict /CMap defineresource pop\nend end");
const used=new Set(),pageIds=[];
const W=595,H=842,margin=46;
let ops=[],y=0,pageNo=0;
const hex=t=>[...t].map(c=>{const n=c.codePointAt(0);return (n<=65535?n:0x25a1).toString(16).padStart(4,"0");}).join("");
function text(t,x,yy,size,color="0.13 0.20 0.17"){
 for(const c of t)used.add(c.codePointAt(0));
 ops.push(color+" rg BT /F1 "+size+" Tf 1 0 0 1 "+x+" "+yy+" Tm <"+hex(t)+"> Tj ET");
}
function rect(x,y,w,h,color){ops.push(color+" rg "+x+" "+y+" "+w+" "+h+" re f");}
function start(title,kicker){
 if(ops.length)finish();
 pageNo++;ops=[];rect(0,H-12,W,12,"0.14 0.33 0.24");
 text("PREDICTIVE FOOD AGENT   /   IMPLEMENTATION GUIDE",margin,H-40,9,"0.30 0.43 0.34");
 text(kicker,margin,H-68,11,"0.30 0.43 0.34");text(title,margin,H-101,23);
 y=H-132;
}
function finish(){
 rect(margin,42,W-2*margin,1,"0.75 0.81 0.75");text("飯糰助理  |  期末專案串接指南",margin,26,9);text(String(pageNo).padStart(2,"0"),W-margin-18,26,9);
 const content=stream(ops.join("\n"));pageIds.push(add("<< /Type /Page /Parent "+pages+" 0 R /MediaBox [0 0 "+W+" "+H+"] /Resources << /Font << /F1 "+type0+" 0 R >> >> /Contents "+content+" 0 R >>"));
}
function wrap(t,size,max){
 const out=[];let line="",w=0;
 for(const c of t){const cw=width(c.codePointAt(0))*size/1000;if(w+cw>max&&line){out.push(line);line="";w=0;}line+=c;w+=cw;}
 if(line)out.push(line);return out;
}
function lineBlock(t,size=12,color="0.13 0.20 0.17",indent=0){
 for(const row of wrap(t,size,W-2*margin-indent)){
  if(y<66)throw Error("Page "+pageNo+" overflow at "+t.slice(0,24));
  text(row,margin+indent,y,size,color);y-=size*1.55;
 }
}
function section(t){y-=9;lineBlock(t,15,"0.16 0.35 0.25");y-=3;}
function para(t){lineBlock(t);y-=6;}
function code(lines){y-=3;for(const l of lines){lineBlock(l,10,"0.16 0.30 0.23",10);}y-=8;}

start("五個子系統如何接起來","01  /  架構與交付");
para("目標是在 116/1/8 前完成可展示的飯糰助理。使用者開啟單一對話，系統依情境詢問、理解需求、推薦候選、確認訂餐、追蹤模擬訂單，再用回饋更新偏好。");
section("實作方式");
para("採 Node.js 24 與 JavaScript 模組。由一個流程控制器協調五個模組。各模組只讀寫約定的資料，透過函數呼叫傳回結果。定時提醒與訂單狀態變更由事件通知介面。初期可在同一個程序執行，日後再替換成 HTTP 或佇列。");
code(["情境 → alarm → 對話 → decision → 使用者確認","                                  ↓","                         order → learning","                                  ↓","                        更新偏好與下次推薦"]);
section("資料真實性");
para("店家資料來自可取得的來源；菜單、價格及成分無法驗證時顯示未知。正式平台未授權前使用清楚標示的模擬訂單。模擬資料與真實店家資料分開，展示時標示來源。");
section("角色與責任");
para("組長管理範圍、時程與展示。CTO 負責共用契約、決策引擎及整合。其餘四人分別負責鬧鐘、對話、訂單、學習。每個模組交付程式、測試與使用說明。");

start("先約定共用資料","02  /  契約與檔案");
para("建立 contracts.mjs，集中定義欄位。以範例 JSON 作為測試資料，所有模組使用同一版本。以下是建議契約，欄位未知時使用 null，禁止模型自行補值。");
code(['{ "sessionId": "demo-01", "mealId": "2027-01-05:lunch",',
'  "context": { "time": "2027-01-05T12:00:00+08:00",',
'    "location": null, "weather": "rain", "atHome": true },',
'  "intent": { "category": "咖哩", "budget": 200 },',
'  "preferences": { "hard": ["花生"], "disliked": [],',
'    "weights": { "清淡": 0.7 } } }']);
section("建議資料夾");
code(["src/contracts.mjs       共用欄位與驗證","src/alarm.mjs           情境與提醒","src/conversation.mjs    對話狀態與需求","src/decision.mjs        過濾與排序","src/order.mjs           模擬訂單狀態機","src/learning.mjs        回饋與偏好更新","src/controller.mjs      流程協調與事件","tests/                 單元與整合測試"]);
para("上述為建議拆分路徑。現有 agent.mjs 是介面與流程入口，agent-logic.mjs 包含多種規則，foodpanda.mts 是店家轉接。先寫測試，再逐步搬移函數，保持舊入口可執行。");

start("一、鬧鐘接對話","03  /  情境與需求");
para("鬧鐘模組接收目前時間、天氣、位置與用餐確認狀態。使用者明確設定住家後才判斷在家。每 30 分鐘檢查一次，依餐次建立 mealId，避免重複建立提醒。");
code(['export function checkAlarm(ctx, meal) {',
'  if (meal.confirmedEaten) return null;',
'  if (!ctx.nearMeal) return null;',
'  return { type: "meal.reminder", mealId: meal.id,',
'    reason: ctx.atHome && ctx.weather === "rain"',
'      ? "下雨且在家" : "接近用餐時間" };',
'}']);
section("對話接收事件");
para("控制器收到 meal.reminder 後呼叫對話模組產生問句。對話保存目前階段、餐次及暫時需求。使用者按已用餐時，將 mealId 標為完成。社交行程以事件 ID 記錄已關心，避免重複。");
code(['const intent = parseIntent("想吃咖哩，預算200");',
'// { category: "咖哩", budget: 200 }',
'const result = recommend(shops, intent, preferences);',
'// 將 result 傳給對話介面顯示']);
para("瀏覽器關閉後無法保證定時執行。期末展示可用測試按鈕注入時間與天氣，背景提醒需另接手機或伺服器排程。");

start("二、對話接決策","04  /  候選與排序");
para("先解析明確需求，再由資料轉接層取得附近營業店家。將來源資料轉成統一欄位。指定咖哩時先過濾咖哩類；口渴時找飲料店。無資料時回覆查詢失敗，提供重新查詢。");
section("硬規則與軟評分");
para("硬限制先排除已知不合格候選，例如過敏原、忌口、關店或已知超出預算。成分未知時不得宣稱安全，需由使用者確認。軟偏好在可行集合內調整分數。");
code(['const feasible = shops.filter(s =>',
'  s.open && !s.ingredients.some(x => hard.includes(x)));',
'const score = s => 0.5 * s.ratingNorm',
'  + 0.3 * s.nearNorm + 0.2 * s.preferenceNorm;',
'return feasible.sort((a,b) => score(b)-score(a)).slice(0,3);']);
para("範例假設成分已知且分數已正規化為 0 到 1。實作時先驗證欄位；未知成分進入待確認集合。權重由團隊固定並寫入測試。價格與外送費有來源時才計入總價。");
section("輸出給對話");
para("每個候選回傳 shopId、名稱、距離、評價、費用、來源時間與推薦原因。若只有兩家符合條件，就顯示兩家。LLM 只解釋候選清單，不新增店家或價格。");

start("三、確認接訂單","05  /  狀態機與事件");
para("使用者選擇候選後，對話傳入 shopId、品項、數量、客製、金額、付款方式及本次地址。確認畫面必須讓使用者修改。未確認不得建立已送出的訂單。");
code(['export function createOrder(draft, confirmed) {',
'  if (!confirmed) throw Error("尚未確認");',
'  return { ...draft, status: "待執行", mode: "simulation" };',
'}',
'const next = transition(order, "商家接單");',
'emit({ type: "order.updated", orderId: next.id });']);
section("模擬狀態鏈");
para("待執行 → 已送出（模擬）→ 商家接單 → 外送員取餐 → 已送達。另設取消、失敗、延遲事件。每次轉移檢查目前狀態，非法跳轉回報錯誤。");
para("控制器收到 order.updated 後讀取訂單，更新對話中的狀態訊息。訂單 ID 與事件 ID 用於去重。狀態存於本機資料庫或測試儲存層，重新開啟後可查詢。");
para("正式平台 API 尚未核准時，不發送真實訂單或扣款。模擬狀態需在每次畫面更新標示。");

start("四、回饋接學習","06  /  偏好更新");
para("訂單到達已送達後，控制器邀請回饋。回饋解析成星等、甜度、份量、價格感受與再購意願。學習模組更新軟偏好並保留修改紀錄。");
code(['const feedback = { orderId: "demo-01",',
'  rating: 2, tooSweet: true, again: false };',
'const next = { ...prefs.weights };',
'if (feedback.tooSweet) {',
'  next.sweet = Math.max(0, (next.sweet ?? 0.5) - 0.2);',
'}',
'emit({ type: "preferences.updated", weights: next });']);
para("控制器收到 preferences.updated 後儲存新偏好。下次決策重新讀取權重，降低高甜品項分數。硬限制永遠由使用者明確修改，回饋不可移除過敏限制。");
section("追蹤與驗收");
para("記錄 feedbackId、欄位、舊權重、新權重與時間。重複事件不可再次扣分。測試時準備同一批候選，先排序、套用太甜回饋、再排序，檢查高甜候選分數下降。");
section("狀態保存");
para("以 sessionId 對應對話狀態，以 orderId 對應訂單，以 userId 對應偏好。展示可使用本機測試使用者。真實地址與偏好不提交 Git；資料保存與刪除方式需另行確認。");

start("五、控制器串接","07  /  呼叫與事件");
para("由 controller.mjs 統一接收介面操作。短工作使用同步函數或 async/await。提醒與追蹤使用事件，避免讓對話等待整段配送時間。");
code(['async function onMessage(text, session) {',
'  const intent = parseIntent(text, session);',
'  const shops = await shopProvider.search(intent, session.ctx);',
'  const picks = recommend(shops, intent, session.prefs);',
'  return { type: "recommendations", picks };',
'}',
'on("order.updated", e => renderOrder(e.orderId));',
'on("preferences.updated", e => savePrefs(e.weights));']);
section("接線順序");
para("1. 建立測試用 shopProvider，固定回傳三家店，避免外部服務影響開發。2. 用同一份契約接上對話與決策。3. 加入確認表單與狀態機。4. 最後接回饋與偏好儲存。5. 用真實店家轉接層替換測試來源。");
section("失敗處理");
para("定位拒絕時請手動設定位置。店家查詢逾時回傳可重試訊息。所有候選被排除時列出限制，只有使用者同意才調整預算等軟條件。訂單失敗保持失敗狀態，不自動重送。");
para("上述程式為介面示意。CTO 需補齊事件匯流排、資料驗證與持久化實作，並以測試確認各模組實際輸出一致。");

const demoLines=fs.readFileSync("scripts/demo-flow.mjs","utf8").split(/\r?\n/);
const split=demoLines.findIndex(l=>l.startsWith("function execute"));
start("可執行範例：接線","08  /  demo-flow.mjs 前半");
para("在專案根目錄執行 node scripts/demo-flow.mjs。此範例使用現有 agent-logic.mjs 的意圖、排序、確認與回饋函數。店家及訂單全為測試資料。事件在同一程序內同步傳遞。");
code(demoLines.slice(0,split));
start("可執行範例：完成流程","09  /  demo-flow.mjs 後半");
para("接續上一頁程式。確認後建立模擬訂單，逐步推進並記錄回饋。比較回饋前後候選順序，確認學習資料傳回決策。");
code(demoLines.slice(split));
para("預期輸出包含提醒、候選、狀態變更及回饋後排序。可將 confirmed 改為 false 驗證拒絕建立訂單。正式介面須等待使用者操作後才傳入 true。");
start("六人分工與時程","10  /  Scrum");
para("組員 1 為組長，維護待辦與展示；組員 2 為 CTO，負責契約、決策與整合；組員 3 負責鬧鐘；組員 4 負責對話；組員 5 負責訂單；組員 6 負責學習。每人同時撰寫模組測試。");
section("12/21 - 12/23  啟動");
para("組長與 CTO 確認範圍、共用契約、風險及測試資料。12/23 Review 展示架構、分工與 12/25 任務。");
section("12/24 - 12/30  第一輪");
para("12/25 集中開發五個模組的最小版本。12/26 - 12/28 接通對話與推薦、確認與模擬訂單。12/29 執行整合測試。12/30 Review 展示第一版並調整待辦。");
section("12/31 - 1/5  第二輪");
para("1/1 集中處理定位失敗、空清單、取消、延遲與回饋更新。1/2 - 1/4 完整流程測試。1/5 Review 並凍結主要功能。");
section("1/6 - 1/7  驗收");
para("全組執行整合測試、手機與桌面操作、備援展示。完成簡報、原始碼、測試報告及操作說明。每日開發前進行 10 - 15 分鐘站會，Review 後安排回顧。");

start("整合測試與交付","11  /  驗收清單");
section("自動測試");
code(["node --test tests/*.test.mjs","每次合併後由 CTO 執行，記錄版本與結果。"]);
para("案例 A：下雨且在家、接近餐時，觸發一次詢問。確認已用餐後不再提醒該餐。社交行程只關心一次。");
para("案例 B：輸入想吃甜點或咖哩，候選品類符合需求。輸入口渴，候選為飲料店。測試限制命中、未知成分、超預算與空清單。");
para("案例 C：未確認時不得送出。確認後模擬訂單逐步推進，介面同步顯示。取消與延遲可查詢，重複事件不重複處理。");
para("案例 D：回饋太甜後，下一輪高甜候選分數下降。重啟後可讀取偏好，硬限制保持不變。");
section("工具與展示");
para("VS Code、GitHub Issues 與 Projects 管理開發；Node.js Test Runner 執行測試。Codex 或 ChatGPT 協助撰寫測試、程式與文件，組員審查後合併。可用 Claude 協助檢查規格。");
para("1/7 前交付可執行版本、測試結果、架構圖、分工表、操作文件及 Demo 腳本。依據課程提供的期末作業、雛形法與敏捷式開發、CTO 系統開發簡報整理。");

if(ops.length)finish();
objects[type0]=Buffer.from("<< /Type /Font /Subtype /Type0 /BaseFont /GuideFont /Encoding /Identity-H /DescendantFonts ["+cid+" 0 R] /ToUnicode "+unicode+" 0 R >>");
const widths=[...used].filter(c=>c<=65535).sort((a,b)=>a-b).map(c=>c+" ["+width(c)+"]").join(" ");
objects[cid]=Buffer.from("<< /Type /Font /Subtype /CIDFontType2 /BaseFont /GuideFont /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor "+desc+" 0 R /CIDToGIDMap "+gid+" 0 R /DW 1000 /W ["+widths+"] >>");
const head=tables.get("head"),scale=v=>Math.round(v*1000/units);
objects[desc]=Buffer.from("<< /Type /FontDescriptor /FontName /GuideFont /Flags 4 /FontBBox ["+[36,38,40,42].map(o=>scale(i16(head,o))).join(" ")+"] /ItalicAngle 0 /Ascent 950 /Descent -250 /CapHeight 750 /StemV 80 /FontFile2 "+ff+" 0 R >>");
objects[pages]=Buffer.from("<< /Type /Pages /Count "+pageIds.length+" /Kids ["+pageIds.map(i=>i+" 0 R").join(" ")+"] >>");
objects[catalog]=Buffer.from("<< /Type /Catalog /Pages "+pages+" 0 R >>");
const chunks=[Buffer.from("%PDF-1.7\n%\xE2\xE3\xCF\xD3\n","binary")],offsets=[0];let pos=chunks[0].length;
for(let i=1;i<objects.length;i++){offsets.push(pos);const b=Buffer.concat([Buffer.from(i+" 0 obj\n"),objects[i],Buffer.from("\nendobj\n")]);chunks.push(b);pos+=b.length;}
const xref=pos;let tail="xref\n0 "+objects.length+"\n0000000000 65535 f \n";
for(let i=1;i<offsets.length;i++)tail+=String(offsets[i]).padStart(10,"0")+" 00000 n \n";
tail+="trailer\n<< /Size "+objects.length+" /Root "+catalog+" 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
chunks.push(Buffer.from(tail));fs.mkdirSync("output/pdf",{recursive:true});fs.writeFileSync("output/pdf/飯糰助理-五大子系統串接實作指南.pdf",Buffer.concat(chunks));
console.log("Created "+pageIds.length+" pages");

