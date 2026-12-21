# Predictive Food Agent（AI 智慧飲食預測與對話點餐系統）

對話式飲食助理：開啟直接定位，依時間、天氣、預測用餐時間與地點情境，
從附近真實店家主動推薦具體店家與品項；用講的表達需求，系統列第 1／2／3 名比較，
最後確認付款方式與品項後建立訂餐請求並持續追蹤狀態，送達提醒取餐，
吃完詢問滿意度並學習偏好。

## 核心規則（改程式前先讀）

- **真實資料，不編造**：店家、距離、評分、外送費來自 foodpanda 台灣官方站台的
  即時店家資料（依定位座標、距離排序）；查不到就誠實顯示無法取得。
  各店菜單與品項價格在該店 foodpanda 頁查看；含外送費總價以標示假設的
  行情區間＋平台外送費估算。平台外送時間是統一最低值（至少約 40 分鐘），
  不是各店精確預估。Uber Eats 即時價抓不到時老實說，不編造。
- **硬限制絕對排除**：起始設定只設硬限制（一定不要吃的食物／食材），
  含硬限制的餐點永不推薦、不能加入想吃清單；食材不明預設不推薦，
  需使用者明確確認。過敏原不明顯示警示，確認後才能加入。
- **軟偏好自動學習**：不要一開始設定；依每次訂購、接受／拒絕與滿意度慢慢學，
  學到什麼透明告知、可修改刪除；參考數據不足時以 AI 依網路與附近真實店家
  資料分析推薦並明說。軟偏好不能覆蓋硬限制。
- **意圖優先**：先理解品類與餐別（紅茶找飲料店、早餐只推早餐類），
  指定品牌先找該品牌，不擅自用不相關店家替代；一餐預算預設 NT$200 內（含外送費）。
- **誠實的訂購狀態**：foodpanda／Uber Eats 正式 API 與站內付款尚未核准，
  按確定是建立訂餐請求進入追蹤，不假裝已下單、不直接扣款；
  最後確認要問付款方式與品項是否修改，外送位置依每次定位。
- **個人資料不進 repo**：任何人的飲食偏好、訂單、定位、帳號、金鑰
  都不寫進程式碼或文件（見下方「隱私」）。

完整規格見 [`FRONTEND_SPEC.md`](./FRONTEND_SPEC.md)，
程式碼結構與各模組用途見 [`docs/CODE_MAP.md`](./docs/CODE_MAP.md)，
檔案清單見 [`MANIFEST.md`](./MANIFEST.md)。

## 資料夾結構

```
predictive-food-agent-source/
├── README.md               本文件
├── MANIFEST.md             檔案清單（行數／大小）
├── FRONTEND_SPEC.md        完整規格文件（頁面、元件、API、待確認項目）
├── docs/
│   └── CODE_MAP.md         資料夾結構、各模組用途、Action 與資料表清單
├── space.json              Muse Space 設定（名稱、進入點、runtime）
├── package.json            依賴與 scripts（bun）
├── tsconfig.base.json      TypeScript 共用設定（strict）
├── client/
│   ├── index.html          進入頁
│   ├── build.mjs           前端建置腳本
│   ├── tsconfig.json
│   └── src/
│       ├── App.tsx         應用外殼、導覽、想吃清單、最後確認
│       ├── api.ts          型別化 RPC client
│       ├── components.tsx  共用元件（店家卡、直接訂購、訂單狀態…）
│       ├── lib.ts          型別、估價、時間／狀態工具
│       ├── theme.css       設計 token（深淺色）
│       ├── main.tsx        React 進入點
│       ├── views/          Chat／Recommend／Analytics／Orders／
│       │                   Settings／Onboarding／Spec
│       └── assets/         餐點類型照片（自有檔案）
├── server/
│   ├── tsconfig.json
│   └── src/
│       ├── actions.ts      全部 API Actions（核心邏輯）
│       ├── catalog.ts      餐點類型目錄＋平台連結格式
│       ├── foodpanda.ts    附近即時店家查詢
│       └── schema.ts       資料表定義
└── drizzle/                資料庫遷移 0001–0010（只建結構）
```

## 如何執行

### 目前版本：在 Muse 裡執行（正式使用方式）

本系統是 Muse 的 TypeScript Space：React 前端＋型別化 server actions＋SQLite，
由 Muse runtime 負責建置、資料庫、AI 推論與定期檢查。
在 Muse 開啟「Predictive Food Agent」即可使用，不需另外安裝。

改程式後由 Muse 重新建置；不要手改建置產物（`client/dist`、`server/dist`）。

### 型別檢查（本機可跑）

需要 [Bun](https://bun.sh) 1.3+：

```bash
bun install
bun run typecheck   # client + server 兩邊 tsc --noEmit（strict）
```

注意：`package.json` 裡的 `@hatch/space-sdk` 是 Muse runtime 提供的套件，
不在公開 npm 上；離開 Muse 環境 `bun install` 會在這一個依賴上失敗，
其餘依賴（React 19、TanStack Query、Drizzle ORM、Zod、Recharts、
lucide-react、Tailwind CSS v4）都是公開套件。

### 搬到獨立環境（之後的技術棧決策，尚未定案）

要獨立部署，需要替換 `@hatch/space-sdk` 提供的三個介面，
其餘業務邏輯（`server/src/actions.ts` 的規則、`catalog.ts`、`foodpanda.ts`、
前端 views）可原樣搬移：

1. **Action 傳輸**：`defineAction`／`createActionClient` → 換成自己的
   HTTP API（例如 Hono／Express＋Zod 驗證，request／response schema 可沿用）。
2. **資料庫**：`ctx.db`（Drizzle＋SQLite）→ 換成自己的 Drizzle 連線，
   `server/src/schema.ts` 與 `drizzle/` 遷移可沿用。
3. **AI 推論**：`ctx.inference.complete` → 換成自己的模型 API 呼叫，
   輸入輸出 schema 已定義在 actions 內。

外部資料來源不需金鑰：天氣與區域搜尋用 Open-Meteo 公開 API；
附近店家用 foodpanda 台灣官方站台的即時店家資料（見 `server/src/foodpanda.ts`
檔頭註解）。foodpanda／Uber Eats 正式 API 需平台核准，核准前不假裝站內下單。

## 共同創作

- 以 GitHub repo 為共同中心：Issue 分工、Pull Request 合併。
- 改推薦／對話規則前，先讀上方「核心規則」與 `FRONTEND_SPEC.md`；
  規則有變動時同步更新規格文件與系統內「規格文件」頁（`client/src/views/Spec.tsx`）。
- 測試分工可依模組切：對話理解、品類／餐別過濾、比價估算、
  訂單追蹤與滿意度學習、主動詢問時機。

## 隱私（重要）

- 本原始碼包**不含**任何個人飲食資料、訂單、定位、帳號或金鑰：
  資料庫檔案（`app.db`）、建置產物、含定位紀錄的內部文件都已排除。
- 硬限制預設為空（`server/src/schema.ts` 的 `hard_limits` 預設 `[]`），
  由每位使用者起始設定時自己填；程式裡出現的食材詞彙（牛、鴨、芋頭、菇類等）
  是通用的食材比對邏輯，不是任何人的個人清單。
- 共同創作時請勿把自己的偏好、地址、訂單截圖或登入資料 commit 進 repo；
  `.gitignore` 已排除資料庫與環境檔。
