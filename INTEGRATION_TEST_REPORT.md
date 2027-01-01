# F｜A–F 系統整合與測試紀錄

## 合併方式
比較五份交付 ZIP 的相同相對路徑及內容，選擇具完整 B、C、D、E、Muse 模組的 food-agent.zip 作基底。C 與 D 的功能保留；將 F 的 server、前端、文件、CI 及測試更新逐項合併。D 舊前端未保留 C 的測試資料防護，因此採用 C 的店家識別及測試標示。B 採含提醒訊息、延後、次數與行事曆規則的版本；E 採含回饋日期的版本。鎖定檔使用完整且與 package.json 相符的原版／F 鎖定檔。
去除重複專案目錄、重複文件、node_modules、Mac 系統中繼資料、舊輸出及壓縮檔。render-reference 是獨立雲端服務參考，不是重複專案。保留一份課堂原始文件。未包含個人 .env 金鑰。

## GitHub 快照對接（2027-01-01）

使用組員匯出的 GitHub 快照 bcf9e53726490ead87171835959da326c30f6693 重新建立整合差異。比較 CRLF/LF 換行差異與實質程式差異；GitHub 根目錄之舊版模組更新為已驗證的 A–F 合併版本，保持原有文件、output/ 與 predictive-food-agent-source/ 參考目錄，不刪除 GitHub 原檔。正式提交前需在該快照分支執行 patch 檢查、測試與人工 review。

## F 工作項目驗收

| 項目 | 狀態 | 證據 |
|---|---|---|
| 1 模組整合規劃 | 完成 | 模組來源比對與資料接口合併 |
| 2 前後端串接 | 已實作，HTTP 驗證通過 | server.mjs 靜態路由與 API |
| 3 提醒模組整合 | 已串接 | agent.mjs 呼叫 B evaluateAlarm，支援已吃、延後、忙碌行程 |
| 4 菜單模組整合 | 已串接 | C 菜單來源、預算、禁忌、不喜歡、正向偏好、店家範圍、測試標示 |
| 5 訂單模組整合 | 已串接 | D 報價／確認／追蹤；前端顯示可用費用明細；測試資料禁止正式報價 |
| 6 回饋模組整合 | 已串接 | E recordFeedback 紀錄日期及權重，影響後續前端排序；保留既有店家懲罰 |
| 7 介面調整 | 已實作；Windows 瀏覽器自動測試通過（先前整合版本） | Muse 介面、錯誤提示、取消、來源標示 |
| 8 整體流程測試 | HTTP 與模組測試通過 | 193/193；Windows 兩項瀏覽器測試通過（先前整合版本） |
| 9 錯誤與相容性測試 | 部分完成 | 修正 Windows ANSI 顏色測試、無效付款測試資料、空白座標、損毀設定、取消載入；Playwright 僅選擇開啟中的 dialog |
| 10 GitHub 整合 | 本機對接快照、commit，尚未 push | 依上傳快照產生相容 patch，待使用者驗證最新 HEAD、push、PR |
| 11 專案文件整理 | 完成 | README、環境變數範例及本報告 |
| 12 展示準備 | 程式與測試流程已準備；Windows 離線展示測試已通過 | start:demo、DEMO_GUIDE.md 與 test:ui:demo |

## 測試結果
- Node.js 24：`FORCE_COLOR=1 npm test`，193 項測試全部通過，0 失敗（包含各組原測試、F HTTP 整合測試與行事曆串接測試）。
- `node scripts/demo-flow.mjs` 通過；負面回饋後推薦順位反轉，全部為模擬資料。
- 本機整合環境仍缺 Chromium；使用者於 Windows Node.js v24.21.0 安裝 Chromium 後，test:ui:demo 通過，test:ui 初次因兩個 dialog submit 按鈕發生 strict mode violation，將選擇器改為 dialog[open] button[type=submit] 後通過。上述 Windows 紀錄來自使用者提供之終端機輸出，為先前 F_Final 版本加該修正；GitHub 快照對接後仍需重新執行兩項瀏覽器測試。
- HTTP 測試會使用明確的測試資料／依賴注入，不是真的下單。Gemini、Foodpanda、Uber Eats、Render/Muse 等外部網路及金鑰未實際驗證。
- CI 工作流程已建置，尚未在 GitHub 上執行。正式平台授權、跨裝置持久化、手機背景提醒、客製餐點選項完整 UI 仍有待確認。A 的核心決策排序保持原狀，C 的正向偏好在菜單查詢使用；A 的再次排序可能影響最終三筆候選，需與 A 討論是否調整。

## F 離線展示新增驗證

- `npm run start:demo`：專用本機展示模式，明確標示虛構店家及價格，不讀取實際位置或呼叫外部服務。B 用餐提醒可手動觸發，C 菜單保留預算與禁忌限制，D 透過本機 API 建立模擬訂單及追蹤，E 儲存回饋；正常模式不受影響。
- tests/f-demo.test.mjs 新增三項測試，涵蓋目錄限制、HTTP 模擬訂單及正常模式隔離；共 193 項通過。
- Playwright 展示腳本已納入 CI。先前 F_Final 的兩項瀏覽器測試於 Windows 通過；快照對接後須重跑。
- 本機整合未推送 GitHub。團隊需比對最新分支並建立 PR。

## 展示／驗收步驟

建議先依 DEMO_GUIDE.md 執行離線展示，再依下列步驟驗收正常模式。
1. 解壓縮後進入唯一專案資料夾，執行 npm ci、npm test、npm start。
2. 瀏覽器開啟 http://127.0.0.1:3000，設定偏好及餐時，允許定位或輸入地址。
3. 未取得正式菜單時，可將 .env.example 複製成 .env，設定 ENABLE_MENU_TEST_DATA=1，重啟後輸入「想吃小薯」。所有測試品項與價格均需明確標示。
4. 選品項、數量、配送地址及付款方式，確認模擬訂單。檢查追蹤、送達、回饋以及下一次推薦。
5. 安裝 Chromium（npm run browser:install）後執行 npm run test:ui。Muse 雲端測試須使用本人已授權的服務，不輸入或提交真正付款。
6. 截圖記錄測試結果，確認與小組最新 GitHub main 相容後在獨立 branch 建 PR；不得強制覆蓋組員修改。
