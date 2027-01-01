
import { randomUUID } from "node:crypto";
import { calculateOrderEstimate } from "./src/order.mjs";

const simulationChain = [
  "待執行",
  "模擬商家接單",
  "模擬外送中",
  "模擬已送達"
];

const isValidText = value =>
  typeof value === "string" && value.trim().length > 0;

// 餐點識別碼與客製選項驗證
function normalizeFoodSelection(input) {

  const selection = {};

  if (input.itemId !== undefined) {

    if (!isValidText(input.itemId)) {
      throw Error("餐點識別碼格式錯誤");
    }

    selection.itemId = input.itemId.trim();
  }

  if (input.options !== undefined) {

    if (
      !Array.isArray(input.options) ||
      input.options.length > 30
    ) {
      throw Error("餐點選項格式錯誤");
    }

    if (input.options.length && !selection.itemId) {
      throw Error("客製餐點需要餐點識別碼");
    }

    const seen = new Set();

    selection.options = input.options.map(option => {

      if (
        !option ||
        !["groupId", "optionId", "name"].every(
          key => isValidText(option[key])
        )
      ) {
        throw Error("餐點選項資料不完整");
      }

      const groupId = option.groupId.trim();
      const optionId = option.optionId.trim();

      const key = JSON.stringify([groupId, optionId]);

      if (seen.has(key)) {
        throw Error("餐點選項重複");
      }

      seen.add(key);

      return {
        groupId,
        optionId,
        name: option.name.trim()
      };
    });
  }

  return selection;
}

function publicSelection(data) {

  return {
    ...(data.itemId !== undefined
      ? { itemId: data.itemId }
      : {}),

    ...(data.options !== undefined
      ? { options: structuredClone(data.options) }
      : {})
  };
}

export function createOrderService({
  config = process.env,
  request = fetch,
  clock = Date.now
} = {}) {

  const quotes = new Map();
  const orders = new Map();

  const enabled = channel =>
    Boolean(
      config.ORDER_GATEWAY_URL &&
      String(config.ORDER_GATEWAY_CHANNELS || "")
        .split(",")
        .map(x => x.trim())
        .includes(channel)
    );

  // ==============================
  // 1. 正式閘道串接
  // ==============================

  async function gateway(path, body) {

    const base = new URL(config.ORDER_GATEWAY_URL);

    if (base.protocol !== "https:") {
      throw Error("正式閘道需使用 HTTPS");
    }

    const headers = {
      "Content-Type": "application/json"
    };

    if (config.ORDER_GATEWAY_TOKEN) {
      headers.Authorization =
        "Bearer " + config.ORDER_GATEWAY_TOKEN;
    }

    let r;

    try {

      r = await request(
        base.href.replace(/\/$/, "") + path,
        {
          method: body ? "POST" : "GET",
          headers,
          body: body ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(15000)
        }
      );

    } catch {

      throw Error("授權閘道連線失敗或逾時");

    }

    if (!r.ok) {
      throw Error("授權閘道暫時無法使用");
    }

    try {

      return await r.json();

    } catch {

      throw Error("平台回傳資料格式錯誤");

    }
  }

  // ==============================
  // 2. 金額明細驗證
  // ==============================

  function validatePriceBreakdown(
    breakdown,
    quantity,
    officialTotal
  ) {

    if (breakdown == null) {
      return null;
    }

    if (
      typeof breakdown !== "object" ||
      Array.isArray(breakdown)
    ) {
      throw Error("平台金額明細格式錯誤");
    }

    const estimate = calculateOrderEstimate({
      unitPrice: breakdown.unitPrice,
      quantity,
      deliveryFee: breakdown.deliveryFee ?? null,
      serviceFee: breakdown.serviceFee ?? null,
      discount: breakdown.discount ?? null
    });

    if (
      estimate.estimatedTotal !== null &&
      estimate.estimatedTotal !== officialTotal
    ) {
      throw Error("訂單金額明細與正式報價不一致");
    }

    return estimate;
  }

  // ==============================
  // 3. 訂餐資料驗證與報價
  // ==============================

  async function quote(input) {

    if (!input || typeof input !== "object") {
      throw Error("請確認訂餐資料");
    }

    const {
      channel,
      shopCode,
      shop,
      item,
      quantity,
      address,
      payment,
      mode
    } = input;

    if (!["foodpanda", "Uber Eats"].includes(channel)) {
      throw Error("請確認外送平台");
    }

    if (!isValidText(shopCode) || !isValidText(shop)) {
      throw Error("請確認選擇的店家");
    }

    if (!isValidText(item)) {
      throw Error("請確認並選擇餐點");
    }

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 20
    ) {
      throw Error("請確認數量必須為 1 至 20 的整數");
    }

    if (!isValidText(address)) {
      throw Error("請確認配送地址不可空白");
    }

    if (address.trim().length < 4) {
      throw Error("請確認配送地址是否完整");
    }

    if (!["現金", "信用卡"].includes(payment)) {
      throw Error("請確認付款方式");
    }

    const selection = normalizeFoodSelection(input);

    if (
      mode === "simulation" &&
      config.ENABLE_ORDER_SIMULATION !== "1"
    ) {
      throw Error("目前未開啟模擬訂單");
    }

    if (
      !["simulation", "live"].includes(mode) ||
      (mode === "live" && !enabled(channel))
    ) {
      throw Error("此通路尚未取得正式下單授權");
    }

    const details = {
      channel,
      shopCode,
      shop,
      item,
      quantity,
      address,
      payment,
      mode,
      ...selection
    };

    let total;
    let priceBreakdown = null;
    let externalQuoteId = null;
    let expiresAt = clock() + 300000;

    // 保留原有模擬測試相容性
    if (mode === "simulation") {

      total = 50 * quantity + 30;

    } else {

      const q = await gateway("/quotes", details);

      if (
        !q ||
        !isValidText(q.quoteId) ||
        !Number.isFinite(q.total) ||
        q.total <= 0 ||
        !Number.isFinite(Date.parse(q.expiresAt)) ||
        Date.parse(q.expiresAt) <= clock()
      ) {
        throw Error("平台報價格式錯誤");
      }

      total = q.total;
      externalQuoteId = q.quoteId;
      expiresAt = Date.parse(q.expiresAt);

      priceBreakdown = validatePriceBreakdown(
        q.priceBreakdown,
        quantity,
        total
      );
    }

    const id = randomUUID();

    const q = {
      id,
      ...details,
      total,
      priceBreakdown,
      externalQuoteId,
      expiresAt,
      submitting: false,
      submissionUncertain: false
    };

    quotes.set(id, q);

    return publicQuote(q);
  }

  // ==============================
  // 4. 訂單確認資料
  // ==============================

  function publicQuote(q) {

    return {
      id: q.id,
      channel: q.channel,
      shop: q.shop,
      item: q.item,
      quantity: q.quantity,
      address: q.address,
      payment: q.payment,
      mode: q.mode,
      total: q.total,
      ...publicSelection(q),

      priceBreakdown: q.priceBreakdown
        ? structuredClone(q.priceBreakdown)
        : null,

      expiresAt: q.expiresAt
    };
  }

  // ==============================
  // 5. 訂單建立與重複送單處理
  // ==============================

  async function submit(id, confirmed) {

    if (confirmed !== true) {
      throw Error("請先確認報價");
    }

    const q = quotes.get(id);

    if (!q) {
      throw Error("找不到報價");
    }

    // 已完成的訂單不再重複送出
    if (orders.has(id)) {
      return publicOrder(orders.get(id));
    }

    // 上一次送單結果不明，禁止盲目重送
    if (q.submissionUncertain) {
      throw Error(
        "訂單結果尚未確認，請先核對平台紀錄，勿重複下單"
      );
    }

    if (q.expiresAt <= clock()) {
      throw Error("報價已過期，請重新取得");
    }

    // 防止同時重複點擊確認
    if (q.submitting) {
      throw Error("訂單處理中，請稍後查詢");
    }

    q.submitting = true;

    try {

      let externalId = null;
      let status = "待執行";

      if (q.mode === "live") {

        try {

          const result = await gateway("/orders", {
            quoteId: q.externalQuoteId,
            idempotencyKey: id,
            confirmed: true
          });

          if (
            !result ||
            !isValidText(result.orderId) ||
            !isValidText(result.status)
          ) {
            throw Error("平台未回傳完整訂單確認");
          }

          externalId = result.orderId;
          status = result.status;

        } catch (error) {

          // 無法確認平台是否已收到訂單
          q.submissionUncertain = true;

          throw Error(
            "訂單建立結果尚未確認：" +
            error.message +
            "。請先核對平台紀錄，勿重複下單"
          );

        }
      }

      const order = {
        id,
        externalId,
        status,
        mode: q.mode,
        channel: q.channel,
        shop: q.shop,
        item: q.item,
        quantity: q.quantity,
        total: q.total,
        ...publicSelection(q),
        priceBreakdown: q.priceBreakdown,
        createdAt: clock(),
        updatedAt: clock()
      };

      orders.set(id, order);

      return publicOrder(order);

    } finally {

      q.submitting = false;

    }
  }

  function publicOrder(o) {
    return structuredClone(o);
  }

  // ==============================
  // 6. 訂單狀態查詢
  // ==============================

  async function status(id) {

    const o = orders.get(id);

    if (!o) {
      throw Error("找不到訂單");
    }

    if (o.mode === "simulation") {

      const index = Math.min(
        3,
        Math.floor((clock() - o.createdAt) / 10000)
      );

      o.status = simulationChain[Math.max(0, index)];

    } else {

      if (!isValidText(o.externalId)) {
        throw Error("缺少正式平台訂單編號");
      }

      const result = await gateway(
        "/orders/" + encodeURIComponent(o.externalId)
      );

      if (!result || !isValidText(result.status)) {
        throw Error("目前無法確認平台訂單狀態");
      }

      // 只依照平台實際回傳的狀態更新
      o.status = result.status;
    }

    o.updatedAt = clock();

    return publicOrder(o);
  }

  // ==============================
  // 7. 報價資料查詢
  // ==============================

  function getQuote(id) {

    const q = quotes.get(id);

    if (!q || q.expiresAt <= clock()) {
      throw Error("報價不存在或已過期");
    }

    return {
      ...publicQuote(q),
      submitted: orders.has(id),
      submissionUncertain: q.submissionUncertain
    };
  }

  return {
    quote,
    submit,
    status,
    getQuote,

    capabilities: () => ({
      foodpanda: enabled("foodpanda"),
      "Uber Eats": enabled("Uber Eats")
    })
  };
}
