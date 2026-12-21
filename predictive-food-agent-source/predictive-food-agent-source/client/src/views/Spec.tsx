import type { ReactNode } from "react";
import { SectionTitle } from "../components";

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)] sm:p-5">
      <h3 className="mb-3 text-base font-bold text-[var(--text)]">{title}</h3>
      {children}
    </section>
  );
}

const PAGES: Array<[string, string]> = [
  ["起始設定（先於一切）", "只設定硬限制（一定不要吃的食物/食材，絕對排除、永不推薦）。軟限制不要一開始設定：依每次訂購的喜好、接受/拒絕與滿意度自動學習，學到的內容透明顯示可修改刪除；參考數據不足時以 AI 網路分析即時附近真實店家（評分/評價數/距離/CP值/天氣/餐別）推薦並明說。完成前不推薦餐點；軟限制不能覆蓋硬限制"],
  ["AI 對話（主畫面）", "用講的就好，結論先行、短句、語氣客氣。以顧客想吃的為主：指定品牌/品項先擴大範圍找原品牌（找不到先致歉、給官方外送/Uber/等一下再查等選項，不擅自用不相關店家替代；替代需同意、同品類、明說不是原品牌），品類/餐別對應（紅茶只找飲料店、早餐只推早餐類），硬限制絕對排除。一餐預算預設 NT$200 內（含外送費，可修改、當次可覆寫），超預算不作首選、要明說並給調整方式。比較 foodpanda 與 Uber Eats 哪個便宜（Uber 即時價無法取得時老實說、給便宜門檻，不編造價格）。按「確定，就訂這個」先跳最後確認（確認付款方式以及要點的品項有要修改嗎：品項/客製/數量/店家/預估總價/付款方式，可改數量客製、刪除或加點，付款方式未設定明說並引導選擇、不直接扣款），確認無誤才建立訂餐請求並進入追蹤，不把使用者丟去平台自己點；平台連結只是次要來源查看。正式 API/付款核准前由 Muse 執行送出，狀態誠實顯示"],
  ["附近店家（次要入口）", "先列定位附近 foodpanda 即時店家（距離近、目前可外送優先，含店名/距離/評分/外送費與時間——僅在平台有回傳時），再依硬/軟限制、學習偏好、時段與天氣排序；餐點類型預測只作次要方向。Uber Eats 連結保留為次要選項"],
  ["飲食習慣分析（次要入口）", "每週用餐時間、最常想吃的餐點類型、料理偏好、每月訂餐意圖次數、天氣與地點偏好（只統計本系統訂餐意圖，不含平台消費金額）"],
  ["訂餐意圖（次要入口）", "想吃清單、訂餐意圖儲存/明細/狀態管理、再次加入想吃清單；實際下單在平台官方頁完成"],
  ["個人飲食偏好（次要入口）", "硬限制（一定不要吃 + 過敏原/禁忌）絕對排除；軟偏好自動從訂購與回饋學習、透明顯示可修改刪除（也可手動微調），只影響排序；預設付款方式（最後確認帶入，只記名稱不收卡號）；常用餐時間/地點、個人化開關"],
  ["AI 主動推薦設定（次要入口）", "主開關（預設開啟，可關閉）、各餐別通知時間、勿擾時間、位置授權管理。系統開啟時即時刷新天氣，依目前時間、預測用餐時間、天氣、所在區域/地點情境（在家/在公司/外出中）、偏好與歷史判斷時機，適合時在對話中主動問「要不要吃飯」並從附近即時店家猜一家店（講清店名、距離與原因），快速回覆：我吃過了／要叫外送／換一個／晚點再問／這一餐不要。下雨是獨立觸發：下雨且接近任一用餐時段、下午茶/晚餐前（14:00–17:30）或在家情境時，即使不在各餐別通知時間窗內也會主動問。因主開關/餐別關閉或勿擾而不問時，對話裡明說原因並可一鍵開啟。定期檢查（預設每30分鐘，可設定間隔/每日上限/冷卻）依餐別時間（已儲存地區時區判定）、下雨、在家、勿擾判斷；符合條件且尚未確認吃過這一餐時，於對話首屏跳出詢問卡，未確認前再次提醒（遵守間隔與勿擾），確認吃過了/已訂餐/明確拒絕這一餐後才停止這一餐的詢問，吃過的時間用於學習常用餐時間。沒開啟系統時由 Muse 聊天的定期任務檢查並通知"],
  ["規格文件（次要入口）", "本頁：使用者決策、結構、元件、API 需求與待確認項目（完整版見 FRONTEND_SPEC.md）"],
];

const DECISIONS: Array<[string, string]> = [
  ["1. 前端技術棧：先不決定，只做 Muse 版", "現階段只維護 Muse 版系統；獨立前端的技術棧之後再決定，不再列為矛盾或未定案問題。"],
  ["2. 真實 foodpanda / Uber Eats 資料，不要虛擬資料", "移除所有虛擬餐廳、菜單、價格、距離與送達時間。推薦順序反過來（店家優先）：先依定位座標取得 foodpanda 台灣附近具體店家的即時資料（店名、距離、是否可外送、評分、外送費僅在真實回傳時顯示；外送時間欄位為平台統一最低值（至少約40分鐘、每家店都一樣，非各店精確預估），卡片誠實標示並說明含備餐與外送員媒合、店家連結，並標示查詢時間），再依硬限制、軟限制、學習偏好、時間/天氣/預測餐別，從附近真的有開、距離合理的店挑選，近的與營業中的排前面；不要先隨便說個餐點名稱再找有沒有開。即時店家無法取得時誠實顯示並提供官方附近店家入口，不用虛擬店家或估算距離填充。Uber Eats 搜尋連結保留為次要選項。正式 API 仍需平台核准；下單為想吃清單＋訂餐意圖＋前往店家頁下單，不假裝站內已下單。"],
  ["3. 過敏原資料不明：顯示警示，確認後才能加入想吃清單", "資料區分含有／確認不含／不明，空值不當作不含。明確含有使用者過敏原的餐點直接排除；不明的在對話、預測、想吃清單與意圖確認都顯示警示，確認後才能加入。"],
  ["4. 之後站內付款", "正式 API 核准前只做想吃清單與訂餐意圖，付款在平台官方頁完成，本系統不扣款，畫面明示。"],
  ["5. 之後帳號登入", "現階段單人使用，不需登入；帳號系統之後再做。"],
  ["6. 對話優先，沒有主頁", "開啟系統直接進入 AI 對話畫面；原首頁資訊改為對話開場訊息與餐點卡，其他模組降為次要入口。"],
  ["7. 起始設定：只設硬限制，軟限制自動學習", "軟限制不要一開始設定。硬限制＝一定不要吃，含硬限制的餐點絕對排除、永不推薦、不能加入想吃清單；食材不明、無法確認不含硬限制的餐點預設不推薦，需明確確認才可加入。軟偏好依每次訂購、接受/拒絕與滿意度學習，參考數據不足時以 AI 網路分析即時附近店家推薦並明說「你的紀錄還少，先依網路與附近資料分析推薦，訂幾次後會越來越懂你」；只影響排序，不能覆蓋硬限制。完成起始設定前不推薦餐點；個人硬限制清單只存在系統偏好資料，不寫入公開文件或規格範例。"],
  ["8. 偏好學習：分清這一次與長期", "從對話明確表達（不想吃太多、太辣、預算、清淡、不要某食材）、接受/拒絕推薦與原因、訂餐意圖紀錄、用餐時間/天氣/地點情境學習，逐步更新軟限制與預測（份量、口味、料理、預算、餐別時間、情境偏好）。「今天不想吃太多」只用這一次；「我通常/以後都/我不喜歡」才更新長期偏好，或在對話中確認。學習透明告知（我記下了：…），偏好頁「系統學到的偏好」可查看、修改、刪除。一次拒絕不誤判成永久討厭；誠實呈現為依紀錄調整，不是真實模型訓練。硬限制永遠優先，學習不覆蓋；說某食物絕對不要吃時，詢問是否加入硬限制。"],
  ["10. 餐別與品類對應：早餐只推早餐類、飲料只推飲料店", "依預測用餐時間與使用者常用餐時間判斷餐別（常用餐時間前後窗口，不只看固定時鐘）：早餐時段主動詢問與推薦只推早餐類店家/品項（早餐店、蛋餅、吐司、飯糰、粥、豆漿等，依硬限制排除），不推火鍋、宵夜、晚餐類；午餐、晚餐、宵夜同理依餐別過濾（晚餐不推早餐店、宵夜不推飲料甜點店充數）。飲料意圖盡可能只推飲料/茶飲/咖啡店，不推早餐店、宵夜店、火鍋店等只是附帶賣飲料的店（平台分類含咖啡的披薩店、含飲料的三明治/吐司早餐店都算附帶；想喝豆漿也一樣，專門豆漿店除外且須標示實際分類）；「我很渴/渴了/解渴」等口渴表達就是飲料需求。飲料需求先擴大範圍查附近 480 家目前可外送店家（不只最近 96 家，深夜可外送店家少、飲料店可能在 96 家之外）再列點排名第1/2/3名；附近已有營業中的飲料店時附帶賣飲料的店直接排除、不作額外卡片，只有擴大搜尋後真的沒有營業中的飲料店時才可退而求其次，並明說查了幾家、理由依實際平台分類產生（不得把早餐店宣稱為飲料/茶飲/咖啡店），讓使用者決定。排序仍綜合距離、評分、CP值與含外送費預估總價，硬限制永遠優先。使用者明確指定品類（如早餐想吃火鍋）或在推薦頁自選料理篩選時，依使用者選擇，不套用餐別過濾。"],
  ["11. 顧客意圖優先 + 預算200 + 按確定訂購 + 平台比價 + 精簡客氣（2026-12-17）", "指定品牌/品項（例如麥當勞）先在 foodpanda 擴大範圍搜尋（480家，不只最近96家），再給 Uber Eats 官方入口與品牌官方外送（如麥當勞歡樂送）；找不到先致歉並給下一步選項讓使用者決定，絕不擅自用不相關店家替代（想吃麥當勞推蔥油撈麵店是錯誤示範），替代只能在同意後、真正同品類（速食/漢堡/炸雞專門店）並明說不是原品牌。距離/評分/CP值只排同等選項。一餐預算預設 NT$200 以內（含外送費，存為偏好可修改、當次可覆寫），超預算不得首選、明說並給200內調整方式。主流程：用講的→推薦最符合的一個→按確定先跳最後確認（付款方式與品項有要修改嗎，可改數量/客製、刪除或加點，付款方式未設定明說並引導、不直接扣款）→確認無誤建立請求進追蹤，狀態持續更新通知、送達提醒取餐未確認再提醒，平台連結只是次要查看；正式 API/付款未核准前建立可由 Muse 執行的訂餐請求並誠實顯示狀態。同一需求比較 foodpanda 與 Uber Eats 含外送費總價/低消/已知服務費/距離/平台時間，給便宜結論或門檻，Uber 即時價無法取得時老實標示、不編造。介面文字精簡（結論/店家/品項/總價/距離/一句理由/確定按鈕，明細收合），語氣客氣體貼（請問/謝謝/不好意思），拒絕或找不到先致歉再給選項。"],
  ["9. 自動估算含外送費總價 + 外送時間誠實標示", "推薦卡與「直接幫我訂」確認畫面自動估算預估總價並列明細：品項價格因菜單頁防護無法即時取得，以標示假設的行情區間估算（不編造單一價格），加平台即時回傳的外送費、已知服務費/包材費；未知費用列為未含、折扣不扣除、低消達成與還差多少一併顯示；數量/杯型/份量改變即時重算，也可輸入在 foodpanda 看到的實際單價重算。最終金額以 foodpanda 結帳頁為準。CP值排序納入預估總價。外送時間查證為平台統一最低值（至少約40分鐘），誠實標示、不宣稱近就快。"],
];

const APIS: Array<[string, string, string]> = [
  ["getBootstrap", "—", "偏好、通知設定、想吃清單、訂餐意圖、學到的偏好、對話紀錄一次載入"],
  ["searchPlaces / setRegion", "query / name, lat, lon, tz, mode", "區域搜尋（Open-Meteo Geocoding）與儲存所選區域"],
  ["getWeather", "force", "所選區域即時天氣（Open-Meteo，快取 10 分鐘；開啟系統時 force 即時刷新）"],
  ["getPrediction", "hour, minute, forceShops", "附近即時店家（距離優先）+ 預測用餐時間 + 推薦原因 + 信心程度；店家資料狀態與查詢時間一併回傳"],
  ["getRecommendations", "hour, minute, cuisine, forceShops", "附近即時店家排序（餐別過濾：早餐只推早餐類；飲料只推飲料店、無店時標示退而求其次；硬限制店家/餐點絕對排除）+ 次要餐點方向 + unknownDishes（食材不明、預設不推薦）"],
  ["chat", "message, hour, minute", "AI 多輪對話，先看附近即時店家再推薦具體店名與距離（餐別與品類過濾同上）+ 快速回覆"],
  ["saveHardLimits", "hardLimits[], allergens?, dietary?, prefill?", "起始設定第一步：儲存硬限制（prefill 只填空的未完成設定，不覆蓋已確認清單）"],
  ["completeOnboarding", "hardLimits[], allergens[], dietary", "完成起始設定（只設硬限制，軟限制欄位忽略並存空、之後自動學習）；完成後才推薦/預測/主動詢問"],
  ["savePreferences", "hardLimits[], flavorPreferences[], portion, cuisines, allergens, budget, mealTimes…", "偏好頁分開儲存硬限制與軟限制"],
  ["saveNotifySettings", "enabled, meals, dndStart/End, checkIntervalMinutes, dailyLimit, cooldownMinutes", "儲存定期檢查排程（間隔/每日上限/冷卻）"],
  ["setContext", "contextLabel（在家/在公司/外出中/null）", "儲存目前地點情境"],
  ["getProactivePrompt", "hour, minute, forceShops, refreshWeather, recordPrompt", "定期檢查：依地區時區餐別/下雨/在家/勿擾/每日上限/冷卻/已用餐確認判斷是否詢問，回傳 shouldAsk、reminderDue、mealConfirmation、schedule（下次檢查/觸發原因）與備選方案（foodpanda 即時店家＋Uber Eats 官方搜尋入口、具體品項與客製）"],
  ["confirmMeal", "period, status(eaten/ordered/declined/snoozed), snoozeMinutes", "記錄每餐已用餐確認；吃過了同時學習常用餐時間"],
  ["submitSatisfaction", "orderId, rating, label, portion, price, reorder, reason", "吃完滿意度：透明修正軟偏好並告知學到什麼；硬限制不放寬，新增硬限制只建議、需確認"],
  ["addHardLimit", "term, confirmed=true", "使用者明確確認後才新增硬限制"],
  ["addToWishlist / updateWishlistItem / clearWishlist", "dishId, qty, allergenConfirmed, hardLimitConfirmed / id, qty, note", "想吃清單操作；含硬限制/過敏原拒絕、不明需對應確認"],
  ["saveOrderIntent / createDirectOrder", "finalConfirmed=true, paymentMethod, extraItems[]…", "最後確認無誤（品項/客製/數量/店家/預估總價/付款方式）才建立訂餐請求；付款方式未設定拒絕並引導，不直接扣款、不假裝已下單"],
  ["updateIntentStatus / getOrderNotifications / confirmPickup", "id, status / — / id", "狀態持續更新（待執行→執行中→已送出→製作中→外送中→已送達）每變一次通知一次；送達後取餐提醒（未確認每15分鐘再提醒），confirmPickup 或滿意度後停止並問好吃嗎"],
  ["getAnalytics", "tzOffsetMinutes", "飲食習慣統計"],
];

const PENDING = [
  "foodpanda / Uber Eats 正式 API 申請結果與授權範圍（需平台核准；核准前店家清單以 foodpanda 官方站台即時店家資料為來源，菜單/下單在店家頁）。",
  "各店實際菜單與品項價格：店家菜單介面有機器人防護，系統不抓取也不編造，點店家卡在 foodpanda 店家頁查看；外送費僅在即時店家資料有回傳時顯示；預估總價以行情區間＋平台外送費自動估算並標示假設，可輸入平台實際價格重算，最終以結帳頁為準。",
  "站內付款的金流方式細節：信用卡、行動支付或貨到付款？（已決定之後站內付款；目前不扣款。）",
  "帳號登入方式細節與多裝置同步、個資保存期限（已決定之後帳號登入；目前單人免登入）。",
  "推播管道：Web Push、LINE、Email 或 App 推播？設定已保存，尚未串接發送。",
  "正式 API 核准後站內下單/付款的範圍、配送地址與聯絡欄位（待核准後定義）。",
  "過敏原分類清單是否擴充（目前 9 類）；真實菜單串接後以餐廳提供的三態資料為準。",
  "預測模型：目前為規則評分（偏好/時段/天氣/歷史）；是否導入 ML 模型與訓練資料？",
  "常用餐地點是否需要地址簿與地圖選點？目前為文字標籤 + 區域選擇。",
];

export function Spec() {
  return (
    <div className="space-y-4">
      <SectionTitle title="規格文件（FRONTEND_SPEC 摘要）" />
      <p className="-mt-2 text-sm text-[var(--dim)]">
        完整文件位於專案根目錄 <code className="rounded bg-[var(--surface-2)] px-1">FRONTEND_SPEC.md</code>，
        記錄所有頁面、元件、資料欄位與 API 需求，供後端開發串接。
      </p>

      <Panel title="使用者決策（2026-12-16）">
        <ul className="divide-y divide-[var(--border)]">
          {DECISIONS.map(([name, desc]) => (
            <li key={name} className="py-2.5">
              <p className="text-sm font-bold text-[var(--text)]">{name}</p>
              <p className="text-sm text-[var(--dim)]">{desc}</p>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="頁面模組（對話為主畫面，其餘為次要入口）">
        <ul className="divide-y divide-[var(--border)]">
          {PAGES.map(([name, desc]) => (
            <li key={name} className="py-2.5">
              <p className="text-sm font-bold text-[var(--text)]">{name}</p>
              <p className="text-sm text-[var(--dim)]">{desc}</p>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="資料真實性原則">
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--dim)]">
          <li>天氣為 Open-Meteo 即時資料，依你選擇或授權的區域查詢，並標示來源與更新時間。</li>
          <li>系統內沒有虛擬餐廳、菜單、價格、距離、評分或送達時間。店家、距離、評分、外送費來自 foodpanda 台灣官方站台的即時店家資料（依定位座標、距離排序查詢，2026-12-16 實際驗證回傳），卡片標示查詢時間；查不到就誠實顯示無法取得並附官方附近店家入口，不估算填充。各店實際菜單與品項價格在該店 foodpanda 頁查看；含外送費預估總價為標示假設的行情區間估算。平台回傳的外送時間是統一最低值（至少約40分鐘），不是各店精確預估，距離近仍含備餐與外送員媒合時間。</li>
          <li>foodpanda / Uber Eats 正式 API 需平台核准；核准前不假裝站內已下單，Uber Eats 只保留次要搜尋連結。</li>
          <li>硬限制與過敏原先過濾再排序：含有者絕對排除、永不推薦；食材不明、無法確認不含硬限制者預設不推薦，需明確確認才可加入想吃清單；過敏原不明者警示確認；空值不當作不含；不保證安全。軟限制只影響排序，不能覆蓋硬限制。</li>
          <li>推薦以具體店家卡為主（店名、距離、是否可外送、原因、查詢時間、直達該店連結）；餐點方向卡只作次要參考。</li>
          <li>想吃清單與訂餐意圖只保存在本系統，不扣款、不假裝已下單；分析只統計你實際儲存的訂餐意圖。</li>
          <li>預測信心依紀錄多寡估算並標示依據；沒有歷史紀錄時會明說信心較低。</li>
        </ul>
      </Panel>

      <Panel title="API 串接需求（目前的 Action 介面）">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-xs text-[var(--dim)]">
                <th className="py-1.5 pr-3 font-medium">Action</th>
                <th className="py-1.5 pr-3 font-medium">輸入</th>
                <th className="py-1.5 font-medium">用途</th>
              </tr>
            </thead>
            <tbody>
              {APIS.map(([name, input, use]) => (
                <tr key={name} className="border-t border-[var(--border)] align-top">
                  <td className="py-2 pr-3 font-mono text-xs text-[var(--text)]">{name}</td>
                  <td className="py-2 pr-3 font-mono text-xs text-[var(--dim)]">{input}</td>
                  <td className="py-2 text-[var(--dim)]">{use}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="程式碼地圖（共同創作）">
        <p className="mb-3 text-sm leading-relaxed text-[var(--dim)]">
          程式碼已整理成可交付的原始碼包（README、資料夾結構、各模組用途、執行方式與檔案清單都在包內），
          放在專案文件區 <code className="rounded bg-[var(--surface-2)] px-1">predictive-food-agent-source/</code> 與同名
          <code className="rounded bg-[var(--surface-2)] px-1">.zip</code>，可直接放進 GitHub repo 共同創作。
          原始碼包不含任何個人飲食資料、訂單、定位、帳號或金鑰：資料庫（app.db）、建置產物與含定位紀錄的內部文件都已排除，
          硬限制預設為空、由每位使用者起始設定時自己填。
        </p>
        <pre className="overflow-x-auto rounded-xl bg-[var(--surface-2)] p-3 font-mono text-xs leading-relaxed text-[var(--text)]">
{`README.md            專案說明、如何執行、共同創作規則
docs/CODE_MAP.md     資料夾結構、各模組用途、Action 與資料表清單
MANIFEST.md          原始碼包檔案清單（行數/大小）
client/src/
  App.tsx            應用外殼、導覽、想吃清單抽屜、最後確認
  api.ts             型別化 RPC client（型別來自 server actions）
  components.tsx     店家卡、餐點卡、區域選擇、直接訂購、訂單狀態等共用元件
  lib.ts             型別、餐點圖片、含外送費估價、時間/狀態工具
  theme.css          設計 token（深墨綠/珊瑚、深淺色）
  views/             Chat（主畫面）/ Recommend / Analytics /
                     Orders / Settings（偏好+主動推薦）/
                     Onboarding（只設硬限制）/ Spec（本頁）
  assets/            餐點類型照片（自有檔案，非店家照片）
server/src/
  actions.ts         全部 API Actions：定位/天氣/預測/推薦/對話/
                     學習/訂餐請求/訂單追蹤/滿意度/分析
  catalog.ts         餐點類型目錄（食材/過敏原三態）+ 平台連結格式
  foodpanda.ts       附近即時店家查詢（真實回傳才顯示，不編造）
  schema.ts          資料表定義（偏好/訂單/對話/學習…）
drizzle/             資料庫遷移 0001–0010（只建結構，不種個人資料）
FRONTEND_SPEC.md     完整規格文件`}
        </pre>
        <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
          執行方式：目前版本跑在 Muse 的 TypeScript Space runtime（React + 型別化 server actions + SQLite），
          在 Muse 內開啟即可使用；要搬到獨立環境，需替換 <code className="rounded bg-[var(--surface-2)] px-1">@hatch/space-sdk</code>
          提供的 action 傳輸、資料庫與 AI 推論介面，細節見原始碼包 README。
        </p>
      </Panel>

      <Panel title="待確認項目（未擅自假設）">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-[var(--dim)]">
          {PENDING.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      </Panel>

      <Panel title="操作說明">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-[var(--dim)]">
          <li>第一次開啟先做起始設定：只設定硬限制（一定不要吃），軟限制不用填、之後從訂購與回饋自動學習，紀錄還少時先依 AI 網路分析附近真實店家推薦。完成前不推薦餐點。完成後進入 AI 對話並直接定位：請求瀏覽器定位權限，取得後自動設為目前位置，依座標判斷所在區域並查該地天氣，用於預測與主動詢問；對話開場直接呈現已定位的區域與天氣。只有定位被拒絕或失敗時，才在對話裡請你手動選擇區域作為備援。在家／在公司／外出中無法由定位判斷，不假裝知道，用快速按鈕確認。位置授權管理可關閉位置使用，改為手動選擇。</li>
          <li>直接回覆想吃的口味，AI 會從附近店家挑；或點店家卡直達該店 foodpanda 頁看菜單與價格下單，也可以把符合的餐點方向加入想吃清單；過敏原資料不明時會先跳警示確認。</li>
          <li>在次要入口「偏好」編輯硬限制、查看/修改/刪除學到的軟偏好、設定預設付款方式；軟限制不能覆蓋硬限制。</li>
          <li>訂購最後一步跳最後確認：確認付款方式以及要點的品項有要修改嗎（可改數量/客製、刪除或加點），並依當次定位顯示外送位置請確認門牌/樓層——外送依你每次的定位，不用先設定固定地址，每次開啟和訂購都會重新定位，定位失敗才手動輸入；確認無誤才建立訂餐請求（本系統不扣款、不假裝已下單）。</li>
          <li>「分析」會依你的訂餐意圖累積統計；「主動推薦」預設開啟，系統開啟時即時刷新天氣，會在適當時機（接近預測用餐時間，或下雨且在家／下午茶晚餐前時段）於對話中主動問你要不要吃飯；因設定關閉或勿擾而不問時會明說原因，可回覆我吃過了／要叫外送／晚點再問；未確認吃過這一餐前定期檢查會再次提醒，沒開啟系統時由 Muse 聊天定期任務通知。訂單在「訂單追蹤」與對話首屏持續更新狀態（待執行→執行中→已送出→製作中→外送中→已送達），每次變更通知；送達後提醒取餐、未確認拿到前再提醒避免忘記拿，確認拿到/吃完後停止提醒並詢問滿意度修正偏好。</li>
        </ol>
      </Panel>
    </div>
  );
}
