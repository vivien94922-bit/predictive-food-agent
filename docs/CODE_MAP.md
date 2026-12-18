# 程式碼地圖（CODE_MAP）

Predictive Food Agent 的資料夾結構、各模組用途、API Actions 與資料表清單。
專案說明與執行方式見根目錄 [`README.md`](../README.md)，
完整規格見 [`FRONTEND_SPEC.md`](../FRONTEND_SPEC.md)。

## 架構總覽

```
使用者（手機／桌面）
  └─ client/  React 19 + TanStack Query + Tailwind CSS v4
       │  型別化 RPC（api.ts，型別直接來自 server actions，無 codegen）
  └─ server/  型別化 Actions（Zod 驗證 request／response）
       ├─ SQLite（Drizzle ORM，schema.ts + drizzle/ 遷移）
       ├─ Open-Meteo（天氣、區域搜尋，公開 API、免金鑰）
       ├─ foodpanda 台灣即時店家資料（foodpanda.ts，免金鑰）
       └─ AI 推論（對話理解與推薦理由，經 Muse runtime）
```

前端不直接存取資料庫；所有讀寫都經 server actions。
個人資料只存在執行環境的資料庫裡，不進原始碼。

## 前端 client/src/

| 檔案 | 用途 |
|---|---|
| `App.tsx` | 應用外殼：桌面側欄／手機底欄導覽、想吃清單抽屜、訂餐意圖最後確認（付款方式＋品項修改＋當次定位外送位置）、硬限制／過敏原警示彈窗、起始設定閘門（未完成不進主畫面）、訂單狀態輪詢 |
| `api.ts` | 型別化 RPC client：`createActionClient<typeof Actions>()`，型別來自 `server/src/actions.ts` |
| `components.tsx` | 共用元件：`ShopCard`（店家卡＋估價＋比價）、`DishCard`、`DirectOrderSheet`（直接訂購最後確認）、`OrderStatusCard`、`SatisfactionCard`（滿意度）、`RegionPicker`（區域／定位）、`DeliveryLocationField`＋`useDeliveryLocation`（當次定位外送位置）、`HardLimitEditor`、`EstimateBreakdown`、`RestrictionNotice`、`PlatformLinks` 等 |
| `lib.ts` | 共用型別（由 API response 推導）、餐點圖片對照、含外送費估價（`estimateTotal`）、距離／時間格式化、訂單狀態標籤與流程、餐別常數 |
| `theme.css` | 設計 token：`--bg`／`--surface`／`--text`／`--dim`／`--border`／`--accent`／`--coral`／`--amber`，深淺色（`prefers-color-scheme`），Noto Sans TC |
| `main.tsx` | React 進入點（QueryClient provider） |
| `globals.d.ts` | 資產型別宣告（圖片 import 等） |
| `assets/*.jpg` | 16 張餐點「類型」照片（牛肉麵、飯糰、蛋餅…），自有檔案；不是店家照片，不代表實際餐廳 |
| `views/Chat.tsx` | 主畫面：對話優先、開場定位與天氣、主動詢問卡、推薦卡、快速回覆、訂單狀態與滿意度卡置於首屏 |
| `views/Recommend.tsx` | 推薦頁：附近即時店家排序＋次要餐點方向、料理篩選 |
| `views/Analytics.tsx` | 飲食習慣分析：用餐時間、常吃類型、料理偏好、訂餐次數（只統計本系統紀錄） |
| `views/Orders.tsx` | 訂單追蹤：狀態流程、通知、取餐確認、滿意度、再次加入想吃清單 |
| `views/Settings.tsx` | 偏好頁（硬限制、學到的軟偏好可改可刪、預設付款方式）＋主動推薦設定（開關、餐別時間、勿擾、檢查間隔） |
| `views/Onboarding.tsx` | 起始設定：只設硬限制，軟偏好之後自動學習 |
| `views/Spec.tsx` | 系統內規格文件頁：決策、頁面、API、程式碼地圖、待確認項目（與 FRONTEND_SPEC.md 同步維護） |

## 後端 server/src/

| 檔案 | 用途 |
|---|---|
| `actions.ts` | 全部 API Actions 與核心規則（最大檔案）：定位／區域、天氣、預測、推薦排序（品類／餐別過濾、硬限制排除、預算、CP 值）、對話理解（複合需求、購物車式加／換／移除、錯字與亂打防呆）、偏好學習、訂餐請求、訂單狀態與通知、滿意度學習、分析統計 |
| `catalog.ts` | 餐點「類型」目錄（非餐廳／菜單）：每類的食材與過敏原三態（含有／確認不含／不明）、餐別、品類（餐點／飲料）、平台搜尋關鍵字；foodpanda／Uber Eats 官方搜尋連結格式 |
| `foodpanda.ts` | 附近即時店家查詢：foodpanda 台灣官方站台店家資料（距離排序，店名／距離／評分／外送費／低消，僅真實回傳才顯示）；外送時間為平台統一最低值（至少約 40 分鐘）的誠實標示邏輯；查不到時回傳失敗狀態，不填虛擬店家 |
| `schema.ts` | 資料表定義（Drizzle）：見下方資料表清單。硬限制預設 `[]`，不種任何個人資料 |

## API Actions（server/src/actions.ts）

| Action | 用途 |
|---|---|
| `getBootstrap` | 一次載入：偏好、通知設定、想吃清單、訂單、學到的偏好、對話紀錄 |
| `searchPlaces`／`setRegion`／`locateRegion`／`setLocationMode` | 區域搜尋（Open-Meteo Geocoding）、儲存區域、定位反查、位置授權模式 |
| `getWeather` | 即時天氣（Open-Meteo，快取 10 分鐘，開啟系統時強制刷新） |
| `getPrediction` | 預測用餐時間＋附近即時店家＋推薦原因與信心程度 |
| `getRecommendations` | 附近店家排序（餐別／品類過濾、硬限制排除）＋次要餐點方向 |
| `chat`／`clearChat` | AI 多輪對話（先看附近真實店家再推薦具體店家與品項）／清除對話 |
| `saveHardLimits`／`completeOnboarding` | 起始設定：只存硬限制，完成後才推薦 |
| `savePreferences`／`saveNotifySettings`／`setContext` | 偏好、主動推薦排程、地點情境（在家／公司／外出） |
| `getProactivePrompt`／`confirmMeal` | 主動詢問判斷（餐別／下雨／在家／勿擾／已用餐確認）／記錄每餐確認 |
| `addToWishlist`／`updateWishlistItem`／`clearWishlist` | 想吃清單（硬限制拒絕、不明需確認） |
| `saveOrderIntent`／`createDirectOrder` | 最後確認無誤才建立訂餐請求（付款方式未設定拒絕、不扣款、不假裝下單） |
| `updateIntentStatus`／`getOrderNotifications`／`acknowledgeOrderNotification` | 訂單狀態持續更新與通知 |
| `confirmPickup`／`acknowledgePickupReminder` | 取餐確認／提醒確認（未確認會再提醒） |
| `addIntentToWishlist`／`mergeDuplicateOrders` | 再次加入想吃清單／合併重複訂單 |
| `recordFeedback`／`submitSatisfaction`／`applyPendingFeedbackLearning` | 接受／拒絕與滿意度回饋學習（透明告知學到什麼） |
| `addHardLimit`／`updateLearnedPreference`／`deleteLearnedPreference` | 經確認新增硬限制／修改或刪除學到的偏好 |
| `getAnalytics` | 飲食習慣統計 |

## 資料表（server/src/schema.ts，遷移在 drizzle/）

| 資料表 | 內容 |
|---|---|
| `preferences` | 硬限制、軟偏好、預算、常用餐時間、區域、預設付款方式（只記名稱）、起始設定完成旗標 |
| `notify_settings` | 主動推薦開關、餐別時間、勿擾、檢查間隔／每日上限／冷卻 |
| `cart_items` | 想吃清單品項與數量、備註 |
| `orders`／`order_items` | 訂餐請求／意圖、店家與品項、預估總價、付款方式、當次定位外送位置、狀態、滿意度 |
| `chat_messages` | 對話紀錄 |
| `learned_preferences` | 系統學到的軟偏好（來源、信心，可修改刪除） |
| `weather_cache` | 天氣快取 |
| `meal_confirmations` | 每餐已用餐確認（吃過／已訂／拒絕／延後） |

遷移 `drizzle/0001`–`0010` 只建結構與欄位，不種任何個人資料列。

## 外部資料來源

| 來源 | 用途 | 備註 |
|---|---|---|
| Open-Meteo Forecast API | 即時天氣 | 公開、免金鑰 |
| Open-Meteo Geocoding API | 區域搜尋 | 公開、免金鑰 |
| foodpanda 台灣官方站台即時店家資料 | 附近店家、距離、評分、外送費、低消 | 見 `foodpanda.ts` 檔頭；菜單頁有機器人防護，不抓取也不編造品項價格 |
| Uber Eats 官方搜尋頁 | 次要比價入口 | 即時價無法取得，老實標示 |
| AI 推論（Muse runtime） | 對話理解、推薦理由 | 結構化輸出，伺服器端驗證；失敗時退回規則式回覆並明示 |

foodpanda／Uber Eats 正式 API、站內付款、帳號登入、背景推播皆為之後規劃，
需平台核准，核准前系統誠實顯示狀態、不假裝完成。
