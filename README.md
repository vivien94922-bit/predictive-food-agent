# Predictive Food Agent｜飯糰助理

## 執行

需要 Node.js 24 以上。在 PowerShell 執行

```powershell
Set-Location "C:\Users\willy\OneDrive\桌面\系統分析"
node server.mjs
```

開啟 http://127.0.0.1:3000 。保持終端機開啟。可選設定 OPENAI_API_KEY 與 OPENAI_MODEL 供需求解析使用。

## 操作

開啟後允許定位。輸入「想喝紅茶，預算 200 元」，或按語音輸入。查看店家比較後選擇店家，填寫確認資料，建立待執行請求。輸入「訂單」查看紀錄，輸入「回饋」填寫評價。按設定編輯禁忌、餐時與勿擾時間。

此版本不會送出真實訂單或扣款。平台核准與執行服務仍待串接。詳見 FRONTEND_SPEC.md。

## 結構

- index.html、styles.css　對話外殼與響應式樣式
- agent.mjs　對話元件、定位、設定與請求流程
- agent-logic.mjs　意圖、排序、確認與回饋規則
- server.mjs　本機 HTTP 與模型解析
- foodpanda.mts　店家資料轉接
- request.mjs　舊版需求解析
- tests/　自動測試
- app.js、logic.js、產品設計文件　先前原型與設計資料

## 測試

```powershell
node --test tests/*.test.mjs
```

## 行事曆與情境提醒

從對話選「行事曆／住家」可匯入手機匯出的 .ics 檔，並在已定位時設定住家。住家座標與社交事件時間保存在本機瀏覽器，亦可從同一選單刪除。社交行程只關心一次。支援有明確開始時間的咖啡、朋友、聚餐等事件，尚未支援重複規則、全日事件及跨時區 TZID 解析。

每 30 分鐘在開啟的頁面檢查天氣與用餐情境。接近設定餐時會提出猜測，下雨且距住家約 200 公尺內時會說明情境。提醒後會持續等待該餐的「我已經用餐過」確認，並遵守勿擾設定。歷史不足時依餐時提供猜測。關閉頁面後的檢查、手機背景通知與行事曆持續同步需要原生行動端或後端服務，尚未串接。

設定介面提供主動詢問勾選開關、預算及四餐時間驗證。系統不需要設定勿擾時段。

## 雙平台資料來源

定位後先查詢 /api/shops。providers.mjs 合併 Foodpanda 現有店家查詢與 Uber Eats 授權資料閘道，個別回報 connected、not_configured 或 unavailable。介面顯示來源與連線狀態。查詢結果短暫快取 60 秒。

Foodpanda 既有來源是平台網站使用的店家列表，並非正式合作 API。正式合作介面主要供合作商管理店家與訂單。Uber Eats 亦有合作範圍及權限要求，不能假設可搜尋所有消費者店家。兩者的菜單、價格與下單權限須分別確認。

若團隊取得合法授權的 Uber Eats 資料服務，可設定 UBER_EATS_DATA_URL 為團隊 HTTPS 閘道網址，選用 UBER_EATS_DATA_TOKEN。閘道接收 lat、lon 查詢參數，回傳下列格式。未設定時介面顯示未設定，系統不產生假店家。此閘道為本專案約定的介面，需由取得平台授權的團隊實作。

```json
{
  "fetchedAt": "來源查詢時間 ISO 8601",
  "shops": [{
    "code": "平台店家 ID",
    "name": "店家名稱",
    "cuisines": ["料理類別"],
    "distanceKm": null,
    "rating": null,
    "deliveryFee": null,
    "minOrderAmount": null,
    "isDeliveryAvailable": true,
    "isTemporaryClosed": false,
    "url": null
  }]
}
```

來源文件
- https://developer.foodpanda.com/en/documentation/introduction
- https://developer.uber.com/docs/eats/introduction

## 訂餐流程與正式閘道

選擇店家後輸入品項、數量、地址與付款方式，先取得報價，再於對話確認。未設定正式閘道時只能建立模擬訂單。模擬報價為每份 NT$50 加 NT$30，純測試數值。頁面每 5 秒查詢狀態，送達後停止。

order-service.mjs 提供 quote、submit、status。報價有效 5 分鐘，送單必須帶確認與報價 ID。同一報價重複提交會回傳既有結果。此版本的訂單與報價存於伺服器記憶體，重啟後無法查詢，適合原型展示。

正式整合需要平台授權與團隊實作的 HTTPS 閘道。設定 ORDER_GATEWAY_URL、ORDER_GATEWAY_CHANNELS（foodpanda、Uber Eats，以逗號分隔）及選用 ORDER_GATEWAY_TOKEN。閘道需提供 POST /quotes、POST /orders、GET /orders/{id}。報價回傳 quoteId、total、expiresAt，送單回傳 orderId、status，查詢回傳 status。閘道必須驗證店家、品項、即時總價、使用者付款授權及報價有效期，並依 idempotencyKey 去重。

設定環境變數本身不會取得平台權限。正式部署前需補上持久化、身分驗證、訂單查詢與失敗對帳機制，並由平台確認可用的地區及下單範圍。逾時後可能已送出，必須先對帳，避免重複下單。

## 品項搜尋與熱門排行

輸入「推薦」會優先查詢有平台統計依據的熱門品項。輸入「小薯」或「我要吃麥當勞幫我訂小薯」會搜尋品項並依距離排序。沒有菜單來源時會提示並退回店家列表。

正式菜單需要團隊取得授權後設定 MENU_GATEWAY_URL（HTTPS）及選用 MENU_GATEWAY_TOKEN。此網址是團隊提供的資料閘道，接收 lat、lon、query、popular 查詢參數，回傳 items 與 fetchedAt。品項欄位包括 name、shop、shopCode、channel（foodpanda 或 Uber Eats）、price、available、distanceKm、tags、ingredients、allergens、orderCount、period、metricSource。缺少銷量、統計期間或來源的品項不列入熱門排行。排行按通路及相同統計口徑分組，避免跨平台銷量直接比較。

price 為品項價格，完整配送費用仍須在訂餐報價階段確認。未知成分須由使用者確認。設定閘道之前不會產生真實品項或虛構熱門銷量。

## 正式訂餐地址

訂餐視窗從目前定位的反向地理查詢結果帶入地址。定位無法辨識樓層，請補填樓層／房號；可勾選僅在本機記住該地址的樓層。地址應在送出前核對。正式下單需要已核准的平台授權閘道與菜單來源。介面不提供模擬訂購。測試服務的模擬模式預設關閉，僅測試時透過 ENABLE_ORDER_SIMULATION=1 啟用。

## Muse 工具橋接

muse-bridge.mjs 提供 MCP stdio JSON-RPC 工具。先在本機執行 node server.mjs。支援 MCP stdio 的客戶端可啟動 node muse-bridge.mjs，預設連線 http://127.0.0.1:3000。可用 FOOD_AGENT_URL 指定同一台主機上的服務位址。

工具 find_shops 查店，find_items 搜尋授權菜單，prepare_order 取得正式報價與確認連結，order_status 查訂單狀態。prepare_order 不會送單。使用者開啟連結後在飯糰助理核對總價、地址及付款方式，再按正式訂購。

一般 MCP 用戶端設定範例，路徑請換成實際位置。

~~~json
{
  "mcpServers": {
    "food-agent": {
      "command": "node",
      "args": ["C:/Users/willy/OneDrive/桌面/系統分析/muse-bridge.mjs"],
      "env": {"FOOD_AGENT_URL": "http://127.0.0.1:3000"}
    }
  }
}
~~~

尚未確認 Muse Space 支援本機 stdio MCP。若 Muse 在雲端執行，無法直接存取你的 localhost，需平台支援的遠端連接方式與具身分驗證的部署。請勿直接公開目前無登入保護的本機服務。即使工具可連線，正式訂餐仍須設定已核准的菜單與訂餐閘道。

可執行 node --test tests/*.test.mjs 驗證橋接工具不包含送單工具，並驗證報價確認流程。
