
export function prepareDraft(item, details) {

    // 1. 檢查是否選擇餐點
    if (!item || (typeof item === "string" && !item.trim())) {
      throw new Error("請先選擇餐點");
    }

    // 2. 檢查訂餐資訊
    if (!details || typeof details !== "object") {
      throw new Error("缺少訂餐資訊");
    }

    // 3. 檢查餐點數量
    if (!Number.isInteger(details.quantity) ||
        details.quantity < 1 ||
        details.quantity > 20) {
      throw new Error("餐點數量必須為 1 至 20 的整數");
    }

    // 4. 檢查地址資料格式
    if (details.address != null &&
        typeof details.address !== "string") {
      throw new Error("配送地址格式錯誤");
    }

    // 5. 檢查付款方式資料格式
    if (details.payment != null &&
        typeof details.payment !== "string") {
      throw new Error("付款方式格式錯誤");
    }

    // 6. 整理訂餐資訊
    const draft = {
      item,
      quantity: details.quantity,
      address: (details.address || "").trim(),
      payment: (details.payment || "").trim(),
      status: "待使用者確認",
      submitted: false
    };

    // 7. 建立訂餐草稿
    return draft;
  }

  // 此模組僅負責訂餐草稿。
  // 正式訂單由取得授權的 order-service 處理。


// ==============================
// 訂單預估金額計算
// ==============================

export function calculateOrderEstimate({
    unitPrice,
    quantity,
    deliveryFee = null,
    serviceFee = null,
    discount = null
  } = {}) {

    // 1. 檢查餐點單價
    if (!Number.isSafeInteger(unitPrice) || unitPrice < 0) {
      throw new Error("餐點價格不合法");
    }

    // 2. 檢查數量
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 20
    ) {
      throw new Error("餐點數量不合法");
    }

    // 3. 檢查費用及折扣
    const fees = [deliveryFee, serviceFee, discount];

    for (const fee of fees) {
      if (
        fee !== null &&
        (!Number.isSafeInteger(fee) || fee < 0)
      ) {
        throw new Error("費用或折扣金額不合法");
      }
    }

    // 4. 計算餐點小計
    const subtotal = unitPrice * quantity;

    if (!Number.isSafeInteger(subtotal)) {
      throw new Error("餐點金額超出範圍");
    }

    // 5. 檢查是否有未知費用
    const missingFees = [];

    if (deliveryFee === null) {
      missingFees.push("外送費");
    }

    if (serviceFee === null) {
      missingFees.push("服務費");
    }

    if (discount === null) {
      missingFees.push("折扣");
    }

    // 費用不完整時，不假設費用為零
    let estimatedTotal = null;

    // 6. 計算預估訂單總額
    if (missingFees.length === 0) {

      estimatedTotal =
        subtotal +
        deliveryFee +
        serviceFee -
        discount;

      if (
        !Number.isSafeInteger(estimatedTotal) ||
        estimatedTotal < 0
      ) {
        throw new Error("訂單總金額不合法");
      }
    }

    // 7. 回傳金額明細
    return {
      unitPrice,
      quantity,
      subtotal,
      deliveryFee,
      serviceFee,
      discount,
      estimatedTotal,
      missingFees,
      status: missingFees.length === 0
        ? "預估金額已計算"
        : "部分費用待確認"
    };
  }
