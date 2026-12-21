# 飯糰助理代理實作

保留現有對話介面、店家查詢及訂單服務。新增的 `src/` 模組提供餐時判斷、需求解析、候選篩選、工具註冊、草稿與回饋資料處理。

## 執行

```powershell
npm.cmd install
npm.cmd run browser:install
npm.cmd test
npm.cmd run demo
npm.cmd start
```

Demo 使用 Playwright 開啟本機自建測試網站，輸出測試候選、工具執行紀錄及待確認草稿。所有品項與地址均為測試資料，沒有送單。

## 串接

對話的品項搜尋呼叫 `POST /api/agent/plan`。後端解析需求，呼叫菜單服務，篩選候選並回傳執行紀錄。未設定 `MENU_GATEWAY_URL` 時回報未連線，介面保留原有店家查詢備援。可選擇設定 `OPENAI_API_KEY` 與 `OPENAI_MODEL` 啟用模型工具解析，失敗時使用本機規則。

正式訂單繼續由既有 `order-service.mjs` 處理，必須取得平台授權、設定正式閘道並由使用者確認。Browser Agent 目前僅操作本機測試網站。公開的 foodpanda Partner API 尚不能視為消費者代訂 API。

## 目前限制

鬧鐘與學習模組提供共用邏輯，現有網頁仍負責本機提醒及偏好儲存。背景手機推播、跨裝置同步、正式平台授權及真實送單尚未完成。模型工具與真實菜單閘道需要各自的服務設定才能實測。

## 公開菜單查詢

選店後若無授權菜單，可按「AI 查詢公開菜單」。需在啟動伺服器的環境設定 OPENAI_API_KEY，可用 OPENAI_WEB_MODEL 指定支援網路搜尋的模型。查詢會呼叫付費 API。結果附來源，僅供公開參考，實際外送價以平台結帳為準。沒有金鑰或搜尋結果時可開啟 Google 搜尋，並手動填入平台確認的價格。
