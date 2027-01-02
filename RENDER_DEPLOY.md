# Render 部署

此專案提供根目錄的 `render.yaml`，使用 Node.js Web Service。部署前需將本次提交推送到 Render 所連結的 Git 分支。

1. 在 Render Dashboard 選擇 New → Blueprint，連結專案儲存庫並選擇含有 `render.yaml` 的分支。
2. 如需使用外部 AI，可在 Render 環境變數設定 `GEMINI_API_KEY` 並將 `ENABLE_EXTERNAL_AI` 設為 `1`。啟用前請確認供應商的費用與配額。預設使用本機規則，不呼叫外部 AI。
3. 確認部署設定後選擇 Deploy Blueprint。服務網址由 Render 提供。
4. 此 Blueprint 會產生 `APP_ACCESS_PASSWORD`。開啟網站時以使用者名稱 `demo` 和該密碼登入。密碼可在服務的 Environment 頁面查看或更新。

服務透過瀏覽器定位取得座標，Foodpanda 提供附近可外送店家及料理類別。系統提供 Google 地圖搜尋連結，無須 Google 金鑰。地圖搜尋結果不會自動匯入店家清單。店家菜單及價格需要另行設定授權的 `MENU_GATEWAY_URL`；未設定時僅顯示平台回傳的料理類別。Uber Eats 資料也需要授權的 `UBER_EATS_DATA_URL`。外部服務失敗時不會產生虛構資料。

可在 [中央氣象署開放資料平台](https://opendata.cwa.gov.tw/devManual/insrtuction) 免費申請金鑰，於 Render 設定 `CWA_API_KEY`。未設定或觀測資料不可用時，系統使用 Open-Meteo，請依其使用條款使用。營養資訊來自[食藥署食品營養成分資料庫](https://data.gov.tw/dataset/8543)的食材樣本，每 100 克數值供參考。正式下單仍需獨立授權的訂單閘道。

## 跨瀏覽器同步

1. 在第一個瀏覽器展開「跨瀏覽器同步」，選「建立同步碼」並確認。選「顯示同步碼」後安全保存。
2. 在另一個瀏覽器開啟相同網站，輸入同步碼並選「連結現有同步碼」。最近 200 則文字訊息、飲食設定與回饋摘要會同步。店家卡片、定位、住家、行事曆、配送地址與訂單憑證不會作為設定同步。聊天文字若含個資仍會同步。
3. 同步碼相當於資料存取密碼，請勿分享。若兩邊同時修改，介面會提示版本衝突並提供載入伺服器版本的選項。連結時原有本機資料會先備份至該瀏覽器的 localStorage。

Render 免費 Web Service 的本機檔案會在重新部署、重啟或休眠時消失。要長期保存，請建立 PostgreSQL 資料庫，將連線字串填入 Render 服務的 `DATABASE_URL` 環境變數，再重新部署。程式會自動建立 `food_agent_sync` 表。可使用 [Supabase 免費 PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres) 的 Session pooler 連線字串，依服務商條款及免費額度使用。免費專案可能因閒置而暫停。尚未設定資料庫時，同步僅使用伺服器本機檔案，可能隨服務重啟遺失。

附近補充店家由 OpenStreetMap Nominatim 提供，僅在使用者搜尋具體品項時查詢附近範圍，並快取結果。營業時間、品項及外送需另行確認。請遵守 [Nominatim 使用政策](https://operations.osmfoundation.org/policies/nominatim/)。

## Google Maps 店家搜尋

如需搜尋 Google Maps 店家，請為測試原型申請 [Maps Demo Key](https://developers.google.com/maps/demo-key)，在 Render 的 Environment 設定 `GOOGLE_MAPS_DEMO_KEY` 後重新部署。金鑰只放在伺服器環境變數。個人 Google 帳戶可依資格申請，Demo Key 目前每日每項支援 API 100 次，達限後暫停。此功能僅供測試原型，正式營運需遵守 Google Maps 計費與使用條款。一般 API 金鑰可能產生費用，請勿填入此變數。服務另設每執行個體每日 80 次的應用程式限制，無法取代供應商的配額設定。
