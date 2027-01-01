# F｜離線展示操作指南

## 啟動
需要 Node.js 24 以上。在 PowerShell 進入含 package.json 的專案資料夾：
```powershell
npm.cmd ci
npm.cmd test
npm.cmd run start:demo
```
以瀏覽器開啟 http://127.0.0.1:3000。不需設定 API Key、開啟定位或提供真實地址。畫面應顯示「離線展示模式」。終端機保持開啟。

## 展示流程
1. 依畫面指示完成首次設定，預算可設 200 元。
2. 點選「展示用餐提醒」，展示 B 模組用餐提醒。
3. 選擇「幫我推薦」，或輸入「想吃咖哩」，展示 A 意圖及 C 菜單篩選。
4. 選擇測試咖哩品項及數量，選擇現金等模擬付款方式；確認報價。示範餐點單價 NT$50、模擬外送費 NT$30。
5. 點選「確認模擬訂購」，等待約 30 秒，查看 D 訂單追蹤及送達。
6. 點選「留下回饋」，填寫評分與是否再點，展示 E 回饋紀錄；再次搜尋，觀察推薦排序。
7. 使用 Ctrl+C 停止伺服器。若要切換正常模式，執行 npm.cmd start。

所有展示店家、地址及價格皆為虛構測試資料；不會真的下單或付款。
若需驗收瀏覽器自動化，先執行 npm.cmd run browser:install，再執行 npm.cmd run test:ui 與 npm.cmd run test:ui:demo。
CI 與目前限制見 INTEGRATION_TEST_REPORT.md。
