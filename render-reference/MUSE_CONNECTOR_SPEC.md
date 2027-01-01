# 個人 Muse Connector 合約

請先由本人透過安全流程登記本人 Render 主網址和本人 MUSE_API_KEY。下列「既有 Connector」均指本人新登記的 Connector；若尚無 helper，請建立本人專用 helper。不要把金鑰寫到文件或命令輸出；只設定合約，不自行執行任務。

## search_only
請保留原本 Connector、quote_only helper 與 Space 功能、原始測試歷史。以同一個 Connector 和既有 MUSE_API_KEY 登記 search_only helper，逾時仍為 120 秒：

- GET /api/muse/search-requests?status=pending
- GET /api/muse/search-requests/{requestId}
- POST /api/muse/search-requests/{requestId}/claim，JSON {"claimId":"唯一UUID"}
- POST /api/muse/search-requests/{requestId}/result，JSON 只包含 claimId、result，claimId 必須和領取相同

request.type 為 search_only，payload 包含 platform ("Uber Eats")、query（使用者餐點需求）、budget（新台幣預算）、address（使用者同意分享的配送地址）。僅搜尋現時、可觀察的 Uber Eats 菜單與供應狀態。最多五個吻合的店家品項，遵守預算（商品小計不代表含所有外送費用的總額），無法核對店家／配送區域、價格或目前供應時回報 unavailable。不要用舊搜尋快取或模擬資料，禁止加入或修改購物車、登入操作、下單、付款及自行替換指定餐點。

成功回寫 result 格式（僅欄位示意，數字不是真實菜單）：
```json
{
  "claimId": "領取時的同一UUID",
  "result": {
    "outcome": "found",
    "platform": "Uber Eats",
    "currency": "TWD",
    "items": [
      {
        "shop": "實際店家及分店名稱",
        "item": "實際餐點名稱",
        "price": 80,
        "deliveryFee": null,
        "note": "若無法確認外送費或其他條件，須如實標示"
      }
    ],
    "observedAt": "此次實際查詢時間，UTC ISO"
  }
}
```
每個 item 只能包含上述五欄，price 為真實平台可見的正整數；deliveryFee 未提供填 null；note 無額外資訊填 null，不要宣稱已核對過敏原。禁止以範例數字當真實。items 1–5 筆，不重複，observedAt 必須為任務建立後、有效期限內的實際時間。
失敗 result：{"outcome":"unavailable","reason":"實際原因"}。

quote_only 原有 API 規格保持不變。

## quote_only
請保留現有 Predictive Food Muse Bridge 連接器及安全儲存的 MUSE_API_KEY、120 秒 HTTP 逾時、既有 GET/echo/任務介面及 Space 的前六階段。請新增 quote_only helper/文件規格，使用已登記的同一 Render 網域。不要重新建立連接器，不要存取或要求 WEBSITE_API_KEY。

Base URL：本人新建立且已驗證的 Render HTTPS 主網址（不能直接使用他人網址）
以現有 Bearer 金鑰：
- GET /api/muse/quote-requests?status=pending 查詢待處理報價（僅對使用者指定 requestId 執行）
- GET /api/muse/quote-requests/{requestId} 確認 type=quote_only、payload 及 status。
- POST /api/muse/quote-requests/{requestId}/claim，JSON {"claimId":"每筆任務獨立UUID"}。claimId 須保留，重試使用同一值；若 409 或過期，不要繼續操作。
- 僅在使用者要求並同意範圍內，核對真實 Uber Eats 店家（含分店）、品項（含選項）、數量、配送地址及實際可觀察的購物車／結帳金額。不要變更購物車、送出訂單、付款、登入其他帳號、偽造金額或使用舊資料。若需要改購物車或無法唯讀取得實際總額，回報 unavailable，不得自動執行。有獨立授權才可做後續操作。
- POST /api/muse/quote-requests/{requestId}/result。JSON 如下（欄位格式範例，數字不可當成真實資料）：

```json
{
  "claimId": "使用領取時同一UUID",
  "result": {
    "outcome": "quoted",
    "platform": "Uber Eats",
    "shop": "與任務 payload.shop 完全一致且實際核對",
    "item": "與任務 payload.item 完全一致且實際核對",
    "quantity": 1,
    "currency": "TWD",
    "subtotal": 100,
    "deliveryFee": 30,
    "serviceFee": 10,
    "otherFees": null,
    "discount": null,
    "total": 140,
    "observedAt": "實際查價時的UTC ISO timestamp",
    "source": "checkout"
  }
}
```

source 只能是 cart 或 checkout；金額整數新台幣，subtotal 和 total 必須為實際平台數字。deliveryFee/serviceFee/otherFees/discount 如果平台未提供就填 null，明確為 0 才填 0；所有明細都已知時須和 total 完全一致。不得把舊測試購物車金額當成此次報價；地址、店家、餐點、數量不吻合就回報 unavailable。輸出只允許指定欄位，無法完成時：

```json
{
  "claimId": "使用領取時同一UUID",
  "result": {
    "outcome": "unavailable",
    "reason": "具體原因，請不要包含私人資料或金鑰"
  }
}
```

完成後 GET 同一 requestId，確認 status=completed 或 failed，回報實際 HTTP 狀態與內容，不暴露金鑰或個人資訊。
同一任務不要重複建立、重複領取；領取與回寫可以用相同 claimId 冪等確認。請先只更新 Connector helper 規格，不自行執行報價；等使用者從飯糰助理網站提供 requestId。
禁止實際訂餐或付款。

## cart_preview
保留舊 search_only、quote_only helper 與唯讀排程，不放寬舊任務權限。新增 cart_preview helper，沿用同一 Connector、Bearer MUSE_API_KEY 及 120 秒逾時。不要自動輪詢此類任務，也不要建立新排程。僅當我提供本次 requestId 時處理；本次未指定任務，不實際開啟或變更購物車。

- GET /api/muse/cart-preview-requests/{requestId}，檢查 type=cart_preview、status=pending、有效期限 15 分鐘、payload.cartConsent=true、payload.allowedAction=add_exact_item_only。
- 顯示指定 platform、shop、item、quantity、address，先核對價格、必要選項、促銷數量及既有購物車狀態，向我取得本人當次的明確即時核准。不能以先前排程授權或 payload 代替本人即時核准。
- POST /api/muse/cart-preview-requests/{requestId}/claim，JSON 包含唯一 UUID claimId、approvalConfirmed:true（僅在本人即時核准後填 true；此欄是代理聲明，不是平台核准憑證）。HTTP 409 停止。不得重複領取。
- 僅在空購物車加入精確指定餐點；既有購物車完全相符時只讀取，不再加入。有其他餐點、店家、地址、必要選項、實付價格或促銷數量不一致則停止，要求新確認；不可自行修改、清除、替換或重複加入。不得登入、付款或正式下單。
- POST /api/muse/cart-preview-requests/{requestId}/result，JSON 僅含 claimId（領取時相同）、result。成功 result 欄位：outcome=quoted、platform=Uber Eats、shop/item/quantity 與任務完全相同、currency=TWD、subtotal/deliveryFee/serviceFee/otherFees/discount/total（整數新台幣，未顯示的費用明細可填 null，但 subtotal 和 total 必須真實可核對）、observedAt（UTC ISO）、source=cart 或 checkout、cartState=added_exact 或 unchanged_matching。完整可見費用加總應吻合 total。失敗 result：outcome=unavailable、reason、cartState=not_modified / added_exact / unchanged_matching / unknown，必須如實回報。無法確認真實總額不得回寫 quoted。不要操作正式付款或訂單。
- 讀取完保留購物車，不自動清空；如失敗、逾期或狀態不明，先人工核對再重試。此類任務不允許 GET list-pending（403）。
