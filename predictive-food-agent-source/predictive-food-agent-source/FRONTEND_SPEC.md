# Predictive Food Agent — FRONTEND_SPEC

AI 智慧飲食預測與對話點餐系統的前端規格文件，供後端（Codex）串接開發使用。
本文件記錄所有頁面、UI 元件、資料欄位、API 需求、資料真實性原則與待確認項目。

---

## 1. 產品目標

不是一般網路點餐網站，而是依使用者生活習慣、時間、地點、天氣與歷史飲食紀錄，
預測使用者現在可能想吃什麼的 AI 飲食代理系統，具備個人化、主動推薦與自然語言對話能力。

## 2. 使用者決策（2026-12-16）

1. **前端技術棧先不決定，只做 Muse 版**；獨立前端技術棧之後再決定。
2. **真實 foodpanda / Uber Eats 資料，不要虛擬資料**（2026-12-16 最新要求，推翻先前 Mock 做法）：移除所有虛擬餐廳、菜單、價格、距離與送達時間。系統預測想吃的餐點/料理類型，再提供官方即時搜尋入口——foodpanda 台灣帶關鍵字與定位座標、Uber Eats 台灣帶關鍵字（首次在官方頁輸入外送地址），在平台上看真實餐廳、菜單、價格與送達時間。正式 API 需平台核准，核准前以官方即時頁面為真實資料來源；系統內不顯示未經真實來源驗證的餐廳名、價格、距離、評分或 ETA。下單改為想吃清單＋訂餐意圖＋前往平台下單，不假裝站內已下單。
3. **過敏原資料不明時顯示警示，確認後才能加入想吃清單**；明確含有使用者過敏原的餐點直接排除。資料區分含有／確認不含／不明，空值不可當作不含；對話、預測、想吃清單與意圖確認一致警示。
4. **之後站內付款**；正式 API 核准前只做想吃清單與訂餐意圖，付款在平台官方頁完成，本系統不扣款。
5. **之後帳號登入**；現階段單人使用，不需登入。
6. **對話優先，沒有主頁**：開啟系統直接進入 AI 對話畫面，原首頁資訊（時間、天氣、區域、今日預測、推薦原因、信心）改為對話開場訊息與餐點卡；其他模組降為次要入口。
7. **起始設定只設硬限制，軟限制自動學習（2026-12-18 使用者更正「軟限制不要一開始設定」）**：起始設定只設定硬限制（一定不要吃的食物/食材）與過敏原/禁忌，含硬限制的餐點絕對排除、永不推薦、不能加入想吃清單；食材不明預設不推薦，需明確確認才可加入。軟偏好（喜歡的料理/口味、份量、飲料客製、不喜歡但可接受等）不強迫事先填，依每次訂購的喜好、接受/拒絕與原因、吃完滿意度自動學習，透明顯示於偏好頁可修改刪除，只影響排序、不能覆蓋硬限制。參考數據不足（新使用者/紀錄少）時，推薦改以 AI 網路分析即時附近真實店家（評分/評價數=熱門、距離、外送費/低消=CP值、含外送費預估總價、天氣、餐別）並明說「你的紀錄還少，先依網路與附近資料分析推薦，訂幾次後會越來越懂你」，不得編造店家價格/趨勢。完成起始設定前不推薦餐點。個人硬限制清單只存在系統偏好資料，不寫入公開文件。**訂購最後確認（2026-12-18）**：最後一步必跳確認畫面，列品項/客製/數量/店家/預估總價/付款方式，請使用者確認付款方式、品項有要修改嗎（可改數量/客製、刪除或加點），確認無誤才建立訂餐請求/執行；付款方式未設定明說並引導選擇（偏好頁可設預設，只記名稱不收卡號），不得直接扣款。**訂單狀態持續更新與取餐提醒（2026-12-18）**：狀態待執行→執行中→已送出→製作中→外送中→已送達每次變更主動通知，首屏與訂單追蹤持續更新；送達後提醒取餐，未確認取餐前適時再提醒（定期檢查轉達），避免忘記拿餐點；使用者確認拿到/吃完後停止提醒並問滿意度。
8. **偏好學習（分清這一次與長期）**：從對話明確表達（不想吃太多、太辣、預算、清淡、不要某食材）、接受/拒絕推薦與原因、實際訂單、用餐時間/天氣/地點情境學習，逐步更新軟限制與預測（份量、口味、料理、預算、餐別時間、情境偏好）。「今天不想吃太多」只用這一次；「我通常/以後都/我不喜歡」才更新長期偏好，或在對話中確認。學習透明告知（我記下了：…），偏好頁「系統學到的偏好」可查看、修改、刪除。一次拒絕不誤判成永久討厭；誠實呈現為依紀錄調整，不是真實模型訓練。硬限制永遠優先，學習不覆蓋；說某食物絕對不要吃時詢問是否加入硬限制。
9. **主動推薦情境**：主開關預設開啟（使用者可在設定關閉）。開啟系統時即時刷新天氣（快取 10 分鐘、首次開啟 force），依目前時間、預測用餐時間、天氣、所在區域/地點情境（在家/在公司/外出中）、偏好與歷史判斷時機；適合時 AI 在對話中主動問「要不要吃飯」並從附近即時店家猜一家店與具體品項方向（依硬限制、餐別、距離、評分、CP值），附原因/信心，快速回覆要／換一個／不要／晚一點再問。**下雨是獨立觸發**（2026-12-17 使用者回報「下雨了為甚麼他沒問我吃甚麼」後修復：原主開關預設關閉、且 15:46 不在餐別通知窗內，故從未主動問）：下雨且接近任一用餐時段、下午茶/晚餐前（14:00–17:30）或在家情境（06:00–24:00）時，即使不在各餐別通知時間窗內也主動問；一般詢問窗放寬為通知時間前 60 分至後 120 分。因主開關/餐別關閉、勿擾或起始設定未完成而不問時，對話裡明說原因（主開關關閉時可一鍵開啟）。拒絕冷卻依觸發類型分開（拒絕一般詢問不擋之後的雨天詢問）。推播未串接前誠實標示：僅開啟系統時於對話內詢問，背景推播待串接，沒開啟系統不會跳通知。
10. **餐別與品類對應（2026-12-16 使用者要求）**：依預測用餐時間與使用者常用餐時間判斷餐別（常用餐時間前後窗口，不只看固定時鐘）。早餐時段主動詢問與推薦只推早餐類店家/品項（早餐店、蛋餅、吐司、飯糰、粥、豆漿等，依硬限制排除），不推火鍋、宵夜、晚餐類；午餐、晚餐、宵夜同理依餐別過濾。飲料意圖盡可能只推飲料/茶飲/咖啡店，不推宵夜店、火鍋店等只是附帶賣飲料的店；只有附近完全沒有營業中的飲料店時才可退而求其次，並在回覆中明說「附近飲料店都沒開，才改推這家」，讓使用者決定。排序仍綜合距離、評分、CP值與含外送費預估總價，硬限制永遠優先。使用者明確指定品類或自選料理篩選時依使用者選擇。

11. **顧客意圖優先 + 預算200 + 按確定訂購 + 平台比價 + 精簡客氣（2026-12-17 使用者要求）**：以顧客想要吃的東西為主，距離/評分/CP值只是同等選項間排序。指定品牌/品項（例如麥當勞）先在 foodpanda 擴大範圍搜尋該品牌（480家，不只最近96家），再查 Uber Eats 官方入口與品牌官方外送（如麥當勞歡樂送）；附近沒有時先致歉、誠實說明並提供下一步選項（擴大範圍/換平台/官方外送/自取/等一下再查）讓使用者決定，絕對不要擅自用不相關店家替代，替代只能在使用者同意後、真正同品類（速食/漢堡/炸雞專門店）並明說不是原品牌。主流程不得把使用者丟去 foodpanda 連結自己點：用講的表達需求，系統推薦最符合的一個方案，按「確定」就完成訂購流程並進入訂單追蹤；平台連結只能是次要查看來源。正式 API/付款未核准前，確認後建立可由 Muse 執行的訂餐請求並誠實顯示執行狀態，不得假裝已在平台下單成功。一餐預算預設 NT$200 以內（含外送費，存為預設偏好可修改、當次要求可覆寫）：含外送費預估總價以 200 為上限篩選排序，超過不得首選；最符合意圖方案超過 200 要明說並給 200 內調整方式，不得默默超支。同一需求比較 foodpanda 與 Uber Eats 哪個訂比較便宜（總價/低消/已知服務費/距離/平台時間），給明確結論或便宜門檻；Uber 即時價格無法取得時誠實標示、不編造。介面文字大幅精簡（結論/店家/品項/總價/距離/一句理由/確定按鈕，明細收合），語氣客氣尊重體貼（請問/謝謝/不好意思），拒絕或找不到先致歉再給選項。

## 2.1 資料真實性原則（重要）

| 資料 | 來源 | 標示方式 |
|---|---|---|
| 目前時間 | 使用者裝置 | — |
| 天氣 | Open-Meteo 即時 API（依使用者選擇/授權的區域） | 標示來源與更新時間；失敗顯示上次快取並註明 |
| 區域 | 使用者手動搜尋選擇，或裝置定位授權 | 標示「手動選擇 / 已授權定位」；可關閉位置使用 |
| 餐廳、菜單、價格、距離、評分、送達時間 | **只存在 foodpanda / Uber Eats 官方即時搜尋頁**（連結格式已實際驗證，見 DATA-PLAN.md） | 系統內不顯示未經真實來源驗證的數值；餐點卡附官方即時搜尋連結（foodpanda 帶關鍵字+座標、Uber Eats 帶關鍵字） |
| 預計送達時間 | 平台官方即時頁 | 系統內不顯示，只在平台頁查看 |
| 過敏原 | 三態：含有 `allergens[]`／不明 `allergenUnknown[]`／確認不含（兩者皆無） | 含有者排除；不明者警示 + 確認後才能加入想吃清單；先過濾再排序，不保證安全 |
| 硬限制/食材 | 三態：含有 `ingredients[]`／不明 `ingredientsUnknown[]`／確認不含（兩者皆無） | 含硬限制者絕對排除、永不推薦、不能加入想吃清單；不明者預設不推薦，明確確認後才可加入；軟限制與學習不能覆蓋 |
| 學到的偏好 | 對話表達/接受拒絕/訂單紀錄（`learned_preferences`，含證據次數與來源） | 透明列在偏好頁可修改/刪除；標示依紀錄調整、非模型訓練；一次需求不儲存 |
| 訂單 | 使用者在本系統建立的紀錄 | 明示未送出至餐廳、不收費；狀態由使用者管理 |
| 飲食分析 | 只統計本系統訂單 | 無紀錄時顯示空狀態，不種子假資料 |
| 預測信心 | 規則評分估算 | 標示估算依據；無紀錄時明說信心較低 |
| 主動推薦通知 | 設定已保存，**尚未串接推播** | 設定頁明示不會真的收到推播 |

## 3. 專案資料夾結構

```
predictive-food-agent/
├── FRONTEND_SPEC.md          本文件
├── DATA-PLAN.md              資料來源探測紀錄
├── space.json                應用中繼資料
├── client/
│   ├── index.html
│   └── src/
│       ├── main.tsx          進入點（QueryClientProvider）
│       ├── App.tsx           應用外殼：導覽、想吃清單抽屜、訂餐意圖確認、Toast
│       ├── api.ts            型別化 RPC client（型別來自 server actions）
│       ├── lib.ts            共用型別、餐點圖片對照、時間格式化、useNow
│       ├── components.tsx    共用 UI 元件（見第 5 節）
│       ├── theme.css         設計 token（深墨綠/珊瑚、Noto Sans TC、深淺色）
│       ├── assets/           餐點照片（自有檔案，來源見第 9 節）
│       └── views/
│           ├── Chat.tsx      AI 對話（主畫面，含開場預測訊息）
│           ├── Recommend.tsx 餐點推薦
│           ├── Analytics.tsx 飲食習慣分析（Recharts）
│           ├── Orders.tsx    訂單管理
│           ├── Settings.tsx  個人飲食偏好 + AI 主動推薦設定
│           └── Spec.tsx      規格文件（本文件摘要頁）
├── server/src/
│   ├── actions.ts            全部 API Actions（見第 6 節）
│   ├── catalog.ts            預測餐點類型 + 官方即時搜尋連結格式
│   └── schema.ts             Drizzle 資料表定義（見第 7 節）
└── drizzle/                  SQL 遷移
```

## 4. 頁面規格

### 4.1 AI 對話（Chat，主畫面，沒有首頁）
- 開啟系統直接進入對話；桌面側欄與手機底部導覽以對話為第一入口，
  推薦/分析/訂單/偏好/主動推薦/規格文件為次要入口。
- 開場 AI 訊息（原首頁資訊）：目前日期時間、所選區域（可展開變更，含快速城市、搜尋、裝置定位）、
  即時天氣（溫度、體感、濕度、描述、來源 Open-Meteo、手動更新）、
  今日預測用餐時間（餐別 + 時間 + 依據）、推薦餐點與原因、預測信心 %（依紀錄估算）與依據、
  預測因子 chips、排除品項數；下方接預測餐點卡（官方即時搜尋連結、過敏原警示、加入想吃清單）與「看全部預測」。
- 訊息流：使用者/AI 氣泡、AI 預測餐點卡（圖、名、料理、官方即時搜尋連結、過敏原警示、加入想吃清單）。
- 自然語言輸入（上限 500 字）、快速回覆 chips、開場建議句、思考中狀態、清除對話。
- AI 行為：需求不清時詢問口味/預算/份量；只能預測餐點類型清單內品項；絕不推薦含使用者硬限制/過敏原的餐點，也絕不編造餐廳名、價格、距離、評分或送達時間
  （伺服器端硬過濾）；資料不明者必須提醒確認；絕不宣稱站內已下單，真實下單在平台官方頁，
  下單前導向平台官方頁，意圖先儲存確認。
- 推論失敗時退回關鍵字規則推薦並明示「AI 對話服務暫時無法連線」。

### 4.2 預測餐點（Recommend，次要入口）
- 篩選：料理種類（10 類）。每張卡附 foodpanda / Uber Eats 官方即時搜尋連結。
- 排序：依硬/軟限制、學習偏好、時段與天氣的預測分數（無價格/距離排序，系統內無此資料）。
- 餐點卡：照片、名稱、料理、描述、辣度、份量、官方即時搜尋連結、過敏原三態警示、推薦原因、加入想吃清單（資料不明者按鈕為「確認警示後加入想吃清單」，先跳警示確認）。真實餐廳、價格、距離與送達時間只在平台頁。
- 顯示依硬限制/過敏原絕對排除的餐點類型數；食材不明者另列「預設不推薦」區。

### 4.3 飲食習慣分析（Analytics，次要入口）
- 總覽：訂單總數、累計消費、平均每單。
- 每週用餐時間統計：星期 × 餐別堆疊長條圖。
- 餐點種類偏好：料理份數甜甜圈圖。
- 每月消費分析：近 6 個月消費長條圖。
- 最常購買品項排行（前 8）。
- 不同天氣下的飲食偏好表：天氣狀況（雨天/炎熱/偏冷/舒適/未記錄）× 訂單數 × 最常點料理。
- 不同地點下的餐點選擇表：區域 × 訂單數 × 最常點料理。
- 無訂單時誠實空狀態 + 引導。

### 4.4 訂餐意圖（Orders，次要入口）+ 想吃清單（App 抽屜）
- 想吃清單：品項圖/名/料理、官方即時搜尋連結、過敏原警示、數量增減、移除（數量 0）、前往平台選擇、意圖備註、清空。
- 訂單確認：兩步驟（前往確認 → 確認建立）；含過敏原資料不明品項時須勾選確認；
  明示正式 API 之後申請、站內付款之後規劃，目前只建立本系統紀錄、不送出、不扣款。
- 訂單列表：編號、狀態徽章、時間、餐別、通路、區域、天氣快照、品項摘要、總額。
- 訂單明細展開：品項明細、備註、狀態切換（已確認/準備中/已完成/已取消）、再訂一次。

### 4.5 個人飲食偏好（Preferences，次要入口）
- 喜歡的料理種類（多選 chips）、過敏原/禁忌（多選 chips；含有者排除、不明者警示確認）、
  不喜歡的食物（文字）、飲食型態（文字，如蛋奶素）、平均消費預算（NT$/餐）、
  常用餐地點（文字標籤）、常用餐時間（早/午/晚/宵夜 time inputs）。
- 個人化開關：依天氣推薦、使用所在區域、依歷史紀錄個人化。
- 儲存後即時影響預測與推薦。

### 4.6 AI 主動推薦設定（NotifySettings，次要入口）+ 對話內主動詢問
- 主開關；早餐/午餐/晚餐/宵夜各自啟用 + 通知時間；勿擾時間起訖。
- 時機判斷（`getProactivePrompt`）：主開關開啟、該餐別啟用、非勿擾時間，且目前時間在該餐別通知時間前 30 分鐘至後 90 分鐘內；情境（天氣/區域/在家等）與偏好/歷史影響猜測餐點與原因（下雨天在家加權適合在家吃的餐點，但仍以偏好與歷史為主，不只用刻板印象）。
- 適合時對話出現主動訊息：「要不要吃飯？」+ 情境說明 + 猜測餐點卡（官方即時搜尋連結/過敏原警示）+ 原因 + 信心；快速回覆：要，就吃這個（加入想吃清單，過敏原把關照常）／換一個／不要（本餐不再問）／晚一點再問（延後 30 分鐘）。
- 明示推播尚未串接：目前僅開啟系統/到達時段時於對話內詢問，背景推播待串接，不得假裝已能推播。
- 位置授權管理：目前區域與授權方式、變更區域、關閉/重新開啟位置使用。

### 4.7 規格文件（Spec，次要入口）
- 本文件摘要：使用者決策、頁面模組、資料真實性、API 表、專案結構、待確認項目、操作說明。

## 5. UI 元件清單（client/src/components.tsx）

| 元件 | 用途 | 主要 Props |
|---|---|---|
| `RealDataBadge` | 「真實通路即時搜尋」標示 | — |
| `PlatformLinks` | foodpanda / Uber Eats 官方即時搜尋按鈕 | `dish, compact?` |
| `AllergenNotice` | 過敏原三態警示（含有/不明/確認不含），全站一致 | `dish` | `labels: string[]` |
| `Spicy` | 辣度火焰圖示 | `level: 0–3` |
| `DishCard` | 預測餐點卡（圖/官方即時搜尋連結/過敏原警示/原因/加入想吃清單） | `dish, onAdd, adding, showReasons?` |
| `SectionTitle` | 區塊標題 + 右側操作 | `title, action?` |
| `Toggle` | 開關列 | `label, description?, checked, onChange` |
| `RegionPicker` | 區域選擇（快速城市/搜尋/裝置定位） | `onDone?` |

App 層元件：桌面側欄導覽、手機底部導覽（對話/推薦/訂單/更多）、
「更多」底部選單、想吃清單抽屜（含訂餐意圖確認兩步驟）、Toast。

## 6. API 需求（server/src/actions.ts）

所有 Action 皆有 zod Request/Response schema；前端型別由 schema 推導，無手寫重複型別。

| Action | Request | Response 重點 | 說明 |
|---|---|---|---|
| `getBootstrap` | `{}` | preferences, notifySettings, cart, orders, chatMessages, cuisines, allergens | 首屏一次載入 |
| `searchPlaces` | `{query}` | places[{name, detail, lat, lon, tz}], error | Open-Meteo Geocoding |
| `setRegion` | `{name, lat, lon, tz, mode}` | preferences | 儲存所選/授權區域 |
| `setLocationMode` | `{mode: manual\|off}` | preferences | 開關位置使用 |
| `getWeather` | `{force}` | weather{temp, feelsLike, humidity, precipitation, windKmh, code, description, category, observedAt, fetchedAt, stale, source} \| null, error, regionName | Open-Meteo，快取 30 分鐘 |
| `getPrediction` | `{hour, minute}` | period, predictedMeal{period,label,time,basis}, dish, alternatives[3], confidence, confidenceBasis, factors[], excludedCount | 預測核心（規則評分） |
| `getRecommendations` | `{hour, cuisine?, channel?}` | dishes[]（含 score, reasons）, excludedCount, periodLabel | 排序菜單 |
| `savePreferences` | `{cuisines[], dislikes, allergens[], dietary, budget, mealTimes, frequentLocations[], useWeather, useLocation, useHistory}` | preferences | 儲存偏好 |
| `saveNotifySettings` | `{enabled, meals{breakfast/lunch/dinner/lateNight:{enabled,time}}, dndStart, dndEnd}` | notifySettings | 主動推薦設定 |
| `setContext` | `{contextLabel: 在家\|在公司\|外出中\|null}` | preferences | 目前地點情境 |
| `getProactivePrompt` | `{hour, minute, forceShops, refreshWeather}` | shouldAsk, blockedReason, rainy, trigger(rain/meal_time), situation, predictedMeal, dish, alternatives[], shops[], confidence, confidenceBasis, quickReplies[] | 主動詢問時機判斷（下雨獨立觸發）與猜測附近店家；refreshWeather 於開啟系統時即時刷新天氣 |
| `addToCart` | `{dishId, qty, allergenConfirmed}` | cart | 加入/累加；含過敏原拒絕、不明需 `allergenConfirmed=true` |
| `updateCartItem` | `{id, qty, note}` | cart | qty=0 移除 |
| `clearCart` | `{}` | ok | 清空 |
| `saveOrderIntent` | `{channel, note, hour, minute, confirmed: true, allergenConfirmed, hardLimitConfirmed}` | order | **必須 confirmed=true**；不明需勾選確認；快照區域/天氣/餐別；清空想吃清單；不假裝已下單、不扣款，下單前往平台官方頁 |
| `updateOrderStatus` | `{id, status}` | orders | 狀態管理 |
| `reorder` | `{orderId, allergenConfirmed}` | cart | 再訂一次（同過敏原把關） |
| `chat` | `{message, hour}` | reply, dishes[], quickReplies[], usedFallback | AI 對話（結構化推論 + 規則備援） |
| `clearChat` | `{}` | ok | 清除對話 |
| `getAnalytics` | `{tzOffsetMinutes}` | totalOrders, totalSpend, avgSpend, weeklyMealTimes[], topItems[], cuisineShare[], monthlySpend[], weatherPreference[], locationPreference[] | 習慣分析 |

### 預測/推薦評分規則（目前實作，`scoreDishes`）
- 硬排除：含使用者過敏原、不喜歡關鍵字、素食型態下的肉/海鮮（先過濾再排序）。
- 過敏原資料不明（對使用者）：保留顯示、扣 5 分、卡片警示、確認後才能加入想吃清單。
- 加分：符合目前餐別 +20、喜歡料理 +18、預算內 +10、天氣適性符合 +14
  （炎熱≥28°C 清爽、偏冷≤18°C 熱食、雨天熱湯）、歷史點過該品項（上限 +15）、
  常點該料理（上限 +10）；距離扣分（km × 2）；超預算扣分。
- 信心：基礎 32 + 訂單紀錄（每筆 +3，上限 +30）+ 偏好完整度 + 天氣可用 +
  第一名領先幅度，夾在 25–92%。

### 後端串接時需替換/新增的 API
1. foodpanda / Uber Eats 正式 API（已決定之後申請）：取得授權後以真實餐廳/品項/價格/距離/營業狀態取代 `catalog.ts`，Dish 介面不變，`is_mock` 改為 false。
2. 外送 ETA API：取得真實送達時間後才在 Dish 增加 `etaMinutes` 並顯示（此前 null 不顯示）。
3. 訂單送出 API：`createOrder` 成功後轉送餐廳/平台，回寫外部訂單編號與狀態 webhook。
4. 站內付款 API（已決定之後做）：建立訂單前授權/扣款，失敗不得建單。
5. 推播服務：依 `notify_settings` 排程發送（Web Push / LINE / Email 待確認），尊重勿擾時段。
6. 帳號登入與多裝置同步（已決定之後做）：所有資料表加 `user_id`。

## 7. 資料欄位（資料表）

### preferences（單列，id=1）
`cuisines` JSON string[]、`dislikes` text、`allergens` JSON string[]、`dietary` text、
`budget` int?（NT$）、`meal_times` JSON {breakfast/lunch/dinner/lateNight: "HH:MM"|null}、
`frequent_locations` JSON string[]、`use_weather/use_location/use_history` 0/1、
`region_name` text?、`region_lat/lon` real?、`region_tz` text?、
`location_mode` manual|granted|off、`context_label` 在家|在公司|外出中|null、`updated_at` timestamp。

### notify_settings（單列，id=1）
`enabled` 0/1、`meals` JSON {各餐別:{enabled,time}}、`dnd_start/dnd_end` "HH:MM"?、`updated_at`。

### cart_items
`id`、`dish_id`、`qty`、`note`、`created_at`。

### orders
`id`、`code`（PFA-YYYYMMDD-NNNN）、`status` confirmed|preparing|completed|cancelled、
`total` int、`channel` foodpanda|ubereats|own、`region_name`?、`weather_desc`?、
`weather_temp` real?、`meal_period`、`note`、`created_at`。

### order_items
`id`、`order_id`、`dish_id`、`name`、`cuisine`、`price`、`qty`（下單當下快照）。

### chat_messages
`id`、`role` user|assistant、`content`、`dish_ids` JSON string[]、`created_at`。

### weather_cache
`id`、`region_key`（lat,lon）、`payload` JSON、`fetched_at`（30 分鐘快取）。

### Dish（菜單品項介面，catalog.ts）
`id, name, cuisine, searchKeyword, tags[], allergens[]（含有）,
allergenUnknown[]（不明；兩者皆無 = 確認不含）, ingredients[], ingredientsUnknown[], searchKeyword, platformLinks{foodpanda, ubereats}, portionSize, mealPeriods[],
weatherAffinity (hot|cold|rainy|any), spicy 0–3, portionSize, description`
API 回傳另加 `platformLinks{foodpanda, ubereats}`（官方即時搜尋，foodpanda 帶座標）, `allergenWarning[], hardLimitHits[], hardLimitUnknown[], allergenSafeForUser, score, reasons[]`。訂餐意圖品項另加 `platformLinks, allergenWarning[], containsUserAllergen[], hardLimitWarning[], containsHardLimit[]`。

## 8. 待確認項目（未擅自假設，需產品決策）

已決策項目見第 2 節，不再列為待確認。以下為細節待定：

1. foodpanda / Uber Eats 正式 API 申請結果與授權範圍（已決定之後申請）。
2. 預計送達時間的資料來源（取得前不顯示）。
3. 站內付款的金流方式細節（已決定之後站內付款；目前不扣款）。
4. 帳號登入方式細節、多裝置同步與個資保存期限（已決定之後帳號登入；目前單人免登入）。
5. 推播管道：Web Push / LINE / Email / App 推播（設定已保存，未發送）。
6. 自有訂餐通路由誰接單、能否跨餐廳下單、配送地址與聯絡欄位。
7. 過敏原分類清單是否擴充（目前 9 類）。
8. 預測模型是否導入 ML（目前規則評分）與訓練資料來源。
9. 常用餐地點是否需要地址簿/地圖選點（目前文字標籤 + 區域選擇）。
10. 餐點照片授權：目前為網路搜尋的示意照片，正式上線應換成餐廳授權圖片。

## 9. 餐點照片來源（示意圖，正式上線需換授權圖）

照片經 image-search 搜尋後下載至 `client/src/assets/`（自有檔案，不熱連結）。
來源頁：牛肉麵 omnivorescookbook.com、鮭魚壽司 gendai.media、麻辣燙 culturaasiatica.com、
雞胸沙拉 confettiandbliss.com、漢堡 smashdburgercork.ie、義大利麵 artofit.org、
滷肉飯 onehappybite.com、石鍋拌飯 vecteezy.com、河粉 ourviet.com、
蔥抓餅 laurel.com.tw、拉麵 palatepalace.com、打拋豬飯 cooking-therapy.com。

## 10. 環境安裝及執行說明

本專案為 Muse Web Artifact（TypeScript runtime：React client + server actions + SQLite）。

- 開發/建置：由 Muse artifact 工具鏈建置（`web_artifacts.build`），
  產物註冊後於 Muse 客戶端開啟；不需要手動 `npm install` 或啟動 dev server。
- 相依套件：react、@tanstack/react-query、drizzle-orm、zod、recharts、lucide-react、tailwindcss。
  新增套件須經 artifact 套件審核流程（`web_artifacts.add_dependencies`）。
- 型別檢查：`bun run typecheck`（client + server）。
- 資料庫：`app.db`（SQLite），結構以 `drizzle/*.sql` 遷移管理，建置時自動套用。
- 外部服務：Open-Meteo（天氣/地名，免金鑰）；AI 對話使用平台推論（ctx.inference）。
- 若要移植為獨立前後端專案：client 為標準 React + Vite 相容結構，
  `api.ts` 的 RPC 可替換為 REST client；server actions 對應第 6 節 API 表逐一實作即可。

## 11. 頁面操作說明

1. 開啟系統直接進入 AI 對話：開場訊息顯示時間、天氣、今日預測與推薦餐點；先選擇所在區域（快速城市/搜尋/裝置定位）天氣更準。
2. 直接回覆想吃的口味，或點餐點卡加入想吃清單；過敏原資料不明時先跳警示確認。
3. 次要入口「偏好」設定喜歡料理、過敏原、預算與常用餐時間，預測與推薦立即調整。
4. 開啟想吃清單確認品項、通路、備註，兩步驟確認後建立訂單紀錄（不送出、不扣款）。
5. 「訂單」查看紀錄/明細、切換狀態、再訂一次；「分析」看習慣統計。
6. 「主動推薦」開啟後，系統在適當時機於對話中主動問要不要吃飯；可設定各餐別通知時間、勿擾時段與位置授權。
