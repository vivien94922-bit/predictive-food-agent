# Render 部署

此專案提供根目錄的 `render.yaml`，使用 Node.js Web Service。部署前需將本次提交推送到 Render 所連結的 Git 分支。

1. 在 Render Dashboard 選擇 New → Blueprint，連結專案儲存庫並選擇含有 `render.yaml` 的分支。
2. 設定 `GEMINI_API_KEY` 為自己的 Gemini API 金鑰。金鑰只存於 Render 的環境變數。
3. 確認部署設定後選擇 Deploy Blueprint。服務網址由 Render 提供。
4. 此 Blueprint 會產生 `APP_ACCESS_PASSWORD`。開啟網站時以使用者名稱 `demo` 和該密碼登入。密碼可在服務的 Environment 頁面查看或更新。

服務透過瀏覽器定位取得座標，Open-Meteo 提供即時天氣，Foodpanda 提供附近可外送店家及料理類別。店家菜單及價格需要另行設定授權的 `MENU_GATEWAY_URL`；未設定時僅顯示平台回傳的料理類別。Uber Eats 資料也需要授權的 `UBER_EATS_DATA_URL`。外部服務失敗時不會產生虛構資料。

Gemini 用於理解對話與搜尋需求，未設定或連線失敗時會使用本機解析。正式下單仍需獨立授權的訂單閘道。
