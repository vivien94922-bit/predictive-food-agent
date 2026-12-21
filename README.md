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
