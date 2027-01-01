# C｜跨平台店家與菜單資料整合模組 — 交付說明

負責檔案：`providers.mjs`、`menu-service.mjs`、`tests/providers.test.mjs`、`tests/menu.test.mjs`
原則：以現有 providers 與 menu service 為基礎補強，沒有另外建立重複的店家／菜單服務，也沒有改動其他組員的模組。

## 這次完成什麼

1. **店家格式統一**（`normalizePartnerShops`）：補上 `address` 欄位（有字串才保留，缺漏或格式不對一律 `null`，不編造地址）、`cuisines` 缺漏時容錯預設為空陣列（不直接丟掉店家），並新增 `dataSource` 與 `dataSourceLabel` 來源標示。既有欄位與行為不變，`server.mjs` 原本的用法不受影響。
2. **菜單品項格式統一**（新增 `normalizeMenuItems`）：統一品項欄位（見下方欄位表）。價格缺漏／無效、缺店家、平台不明的品項不會默默消失，會被排除並在 `invalid` 逐筆標記原因（`missing_price`、`invalid_price` 等）與計數 `invalidCount`。
3. **依店家取得菜單**（新增 `getShopMenu(items, {channel, shopCode, shop})`）：回傳該店完整菜單（含未供應品項，以 `available` 標示），查無店家回 `not_found`、菜單為空回 `empty`，不再只給空陣列讓人猜。
4. **條件篩選**（`selectMenuItems` 改為先正規化再篩選）：
   - 支援關鍵字（比對品項名、店名、描述、標籤）、預算上限、禁忌（`hard`）與不喜歡（`disliked`，不區分大小寫比對品項名、描述、標籤、食材與過敏原）、正向飲食偏好（`liked`，符合者優先排序）及熱門排行。
   - 熱門度沒有期間（`period`）與來源（`metricSource`）就不列入排行，也不會保留未確認的熱門數字。
5. **跨平台比較**：
   - `compareShopsAcrossPlatforms(shops)`：以正規化店名（`normalizeShopName`，去空白、括號分店說明、「-信義店」分隔後綴與「分店／門市」結尾）配對兩個平台的同一家店，回傳各平台外送費、最低消費、評分、距離、地址與較便宜的平台；費用有一邊未知、兩邊平手，或資料來源不一致／未標示（`comparable: false`）時，不宣稱哪邊較便宜。配不到的店不硬湊。`collectProviders` 的回傳也新增 `comparisons` 欄位（附加欄位，不影響既有欄位）。
   - `compareMenuItemsAcrossPlatforms(items)`：共用 `normalizeShopName` 進行同店＋同餐點名配對比價。兩邊資料來源不同（例如一邊測試資料、一邊真實資料）或來源未標示時 `comparable: false`，不給價差結論；同價平手時 `cheapestChannel` 為 `null`（`priceDifference: 0`）。
6. **異常狀態明確回報**：見下方一覽表。`searchMenus` 新增 `menuStatus`（`ok`／`empty`／`no_match`）、`invalidCount`、`comparisons`，並可帶 `channel`、`shopCode`、`liked` 查詢與篩選；原本的 `status` 與 `items` 形狀不變。

## 統一格式欄位表

### 店家（providers.mjs）

| 欄位 | 說明 |
|---|---|
| code / name | 平台店家代碼／店名 |
| address | 地址，缺漏為 null |
| cuisines | 菜系陣列（缺漏或非陣列時預設空陣列） |
| distanceKm / rating | 距離（公里）／評分，無效值為 null |
| deliveryFee / minOrderAmount | 外送費／最低消費，未知為 null（不假設為 0） |
| isDeliveryAvailable / isTemporaryClosed | 是否可外送／暫時歇業（歇業與不可外送的店會被濾掉） |
| channel | 平台來源：foodpanda 或 Uber Eats |
| dataSource / dataSourceLabel | real（平台資料）／test（測試資料）／unknown（來源未標示，非即時確認） |
| url | 店家官方頁面（僅 https） |

### 菜單品項（menu-service.mjs）

| 欄位 | 說明 |
|---|---|
| name / shop / shopCode / channel | 餐點名／店名／店家代碼／平台來源 |
| price | 價格（缺漏或無效的品項進 invalid，不會出現在 items） |
| description | 餐點描述，無則 null |
| tags / ingredients / allergens | 標籤／食材／過敏原陣列（禁忌與不喜歡篩選同時比對這三者、品項名與描述） |
| available | 是否供應中 |
| distanceKm | 距離，無效值為 null |
| orderCount / period / metricSource | 熱門度數據，三者齊全才保留，否則全部 null |
| dataSource / dataSourceLabel | real（平台資料）／test（測試資料）／unknown（來源未標示，非即時確認） |
| fetchedAt / isRealtime | 取得時間；只有 real 且有 fetchedAt 時 isRealtime 才為 true |

## 實際可取得的資料範圍（如實說明）

- **foodpanda 店家**：經 `foodpanda.mts` 取得座標附近的真實店家清單（店名、距離、菜系、評分、外送費、最低消費、地址、官方頁面連結）。但 foodpanda 單店菜單頁有機器人防護，**目前拿不到 foodpanda 的即時菜單品項與價格**，系統不會編造，店家卡片連到官方頁面看真實菜單。
- **Uber Eats 店家**：經 gateway（`UBER_EATS_DATA_URL`）或組員 D 串接的 Muse 橋接取得；未設定 gateway 時 `uberFromGateway` 回報 `not_configured`，不產生假店家。
- **菜單品項**：經 menu gateway（`MENU_GATEWAY_URL`）取得，未設定時 `searchMenus` 預設回報 `not_configured`。gateway 回來的品項標記為 real 並附取得時間；品項本身若標示為測試資料，會保留 test 標示。若需本機展示／驗收點選店家載入菜單流程，可明確透過 `ENABLE_MENU_TEST_DATA=1` 啟用測試菜單模式（預設關閉），該模式所有品項一律標示 `dataSource: "test"`、`dataSourceLabel: "測試資料"`、`isRealtime: false`，介面會明確顯示「測試資料，非即時價格」，且不捏造熱門銷量。
- **模擬／測試資料標示規則**：`dataSource: "test"`（或 `isTestData: true`／`simulated: true`）的資料一律標示「測試資料」；未標示來源的資料標 `unknown`，顯示時應註明「來源未標示（非即時確認）」，不可描述為即時真實的價格、供應情況或熱門程度。測試資料與真實資料不會被拿來互相比價（店家與餐點皆受 `comparable` 保護）。

## 異常狀態一覽

| 情境 | 回報 |
|---|---|
| 平台未設定（Uber Eats／菜單 gateway） | `status: "not_configured"`，空陣列，不編造資料 |
| 平台取得失敗 | 單一平台失敗回 `status: "unavailable"`，另一平台資料照常回傳；雙平台失敗回空陣列 |
| Gateway 非 HTTPS／HTTP 失敗／格式錯誤 | 拋出明確錯誤訊息，不產生假資料 |
| 查無店家（getShopMenu） | `status: "not_found"` |
| 菜單為空 | `status: "empty"`（getShopMenu／normalizeMenuItems）；searchMenus 為 `menuStatus: "empty"` |
| 有品項但篩選後無符合 | searchMenus 回 `menuStatus: "no_match"` |
| 有品項但全部無效 | `status: "no_valid_items"`，invalid 逐筆列原因 |
| 價格缺漏／無效 | 該品項進 `invalid`（missing_price／invalid_price）並計入 invalidCount |
| 輸入格式錯誤 | 店家資料拋出「資料格式錯誤」；菜單輸入非陣列回 `invalid_input` |
| 跨平台配不到同店／同餐點 | 不出現在比較結果，不硬湊 |
| 跨平台費用／價格平手 | `cheapestDeliveryFeeChannel`／`cheapestMinOrderChannel`／`cheapestChannel` 為 `null`，差額為 `0` |

## 怎麼跑測試

```sh
node --test tests/providers.test.mjs tests/menu.test.mjs   # C 模組測試（32 題）
node --test tests/*.test.mjs                               # 全部測試（174 題）
```

C 模組測試涵蓋：地址與菜系缺漏容錯、跨平台同店配對／平手／不配對／來源不一致不比價、費用未知不宣稱便宜、Uber Eats 與菜單 gateway 查詢失敗與格式錯誤處理、菜單正規化、價格缺漏計數、空菜單、查無店家、禁忌／過敏原／描述／標籤與正向偏好篩選、熱門度來源要求、測試資料標示與跨平台餐點比價。

## 給後續串接的提醒

- 推薦系統要拿可比較資料時，用 `collectProviders` 回傳的 `comparisons` 與 `searchMenus` 回傳的 `comparisons` 即可，不用自己再配對。
- 顯示價格／熱門度前先看 `dataSource`、`dataSourceLabel` 與 `isRealtime`：test 要標「測試資料」，unknown 不要寫成即時價格。
- 之後若 foodpanda 菜單或 Uber Eats 菜單有新的取得方式，只要讓資料進 `normalizeMenuItems` 的格式即可，篩選與比價不用改。
