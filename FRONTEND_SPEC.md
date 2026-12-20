# Predictive Food Agent 前端規格

## 產品與範圍

入口直接顯示對話。設定、選店、最後確認、請求紀錄與回饋從對話操作。現有版本為可在本機執行的原型，尚未部署至 Muse。Muse 的定期工作與瀏覽器執行能力需由後續整合提供。

## 頁面與元件

| 元件 | 行為 | 資料 |
|---|---|---|
| 對話外殼 | 顯示訊息、輸入、快速選項、語音輸入 | role、text |
| 情境列 | 顯示時間、定位狀態、即時天氣 | timestamp、coordinates、weather |
| 店家比較卡 | 最多三家，選店後進入確認 | name、distanceKm、rating、deliveryFee |
| 設定對話框 | 編輯硬限制、預算、餐時、勿擾與主動詢問 | hard、budget、times、active、quietStart、quietEnd |
| 訂餐確認 | 填寫品項數量、客製、預估總價、付款方式與本次地址 | shop、item、custom、total、payment、address |
| 請求紀錄 | 顯示未送出的訂餐請求 | id、shop、item、total、status、submitted |
| 回饋 | 記錄星等、口味份量價格感受與再購意願 | rating、detail、again |

## 資料與介面

現有本機 HTTP 介面

- GET /api/shops?lat=…&lon=… 回傳 shops、availableCount、fetchedAt。店家欄位見 foodpanda.mts 的 NearbyShop。失敗回傳 503。
- POST /api/interpret 接收 text、local，回傳 query、budget、model。未設定模型金鑰時使用本機規則。

後端待建議契約，尚未實作

| 介面 | 輸入 | 回傳 |
|---|---|---|
| GET /context | 同意後的位置 | weather、area、observedAt |
| POST /recommendations | context、intent、profileId | candidates、reason、confidence、sources、verifiedAt |
| GET /shops/{id}/menu | channel、shopId | items、price、allergens、availability、updatedAt |
| POST /quotes | items、address、channel、promotion | subtotal、fees、discount、total、expiresAt |
| POST /order-requests | confirmedQuoteId、payment、address、idempotencyKey | requestId、status、submitted |
| GET /order-requests/{id} | requestId | status、updatedAt、tracking |
| POST /feedback | orderId、rating、detail、again | preferenceChanges |
| GET /preferences | 登入身分 | hard、soft、schedule、consent |
| PUT /preferences | 偏好與同意設定 | 更新後資料 |
| POST /reminder-check | context、mealState | reason、eligible、nextCheckAt |

正式訂單狀態需由平台回執推進。預期狀態為待執行、執行中、已送出、製作中、外送中、已送達。未取得回執不得顯示已送出或扣款成功。

## 真實性與限制

目前店家查詢使用現有來源模組。價格、菜單、食材與配送時間尚未驗證，確認表單由使用者填寫。請求只保存在瀏覽器，狀態為待執行。平台訂購、跨平台比價、品牌外送、付款、訂單追蹤尚未串接。未提供價格時不宣稱符合總預算。

目前每 30 分鐘的檢查僅在頁面開啟時執行，使用設定餐時與勿擾時間。背景通知、在家情境與完整歷史餐時預測尚未完成。定位成功後會傳送座標至 Open-Meteo 取得天氣，並於搜尋時傳至本機店家查詢服務。瀏覽器可能要求定位及語音權限。

## 待確認

- Muse 可用的排程、通知及瀏覽器執行介面。
- 平台正式 API、品牌官方通路與付款授權。
- 多使用者登入、資料保存期限與刪除規則。
- 地址確認、取消訂單與異常處理流程。
- 過敏原資料來源及未知成分的確認方式。
- 跨通路價格可比條件、優惠有效期限與費用定義。

## 行事曆與主動關心

本機匯入 .ics 社交行程，保存事件識別與時間，於開始前一小時至開始後 30 分鐘內關心一次。住家位置由使用者明確設定，距離小於 200 公尺視為在家。餐時提醒依設定時間與歷史回饋猜測，未確認用餐時每 30 分鐘再詢問，遵守勿擾時段。瀏覽器關閉時無法執行。持續行事曆同步、背景定位、推播與手機平台授權仍需後端或原生應用串接。匯入目前不展開重複事件，也不解析 TZID。
