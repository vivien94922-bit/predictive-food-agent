
import test from "node:test";
import assert from "node:assert/strict";
import { createOrderService } from "../order-service.mjs";
import { calculateOrderEstimate } from "../src/order.mjs";

// 共用測試資料
const input = {
  channel: "foodpanda",
  shopCode: "test",
  shop: "測試店",
  item: "小薯",
  quantity: 1,
  address: "測試地址",
  payment: "現金",
  mode: "simulation"
};

// ==============================
// 第一部分：原有訂單功能測試
// ==============================

// 1. 訂單確認及模擬狀態測試
test("simulation requires confirmation and progresses without platform calls", async () => {

  let now = 1000;

  const service = createOrderService({
    config: {
      ENABLE_ORDER_SIMULATION: "1"
    },
    clock: () => now,
    request: () => {
      throw Error("unexpected network");
    }
  });

  const q = await service.quote(input);

  await assert.rejects(
    service.submit(q.id, false),
    /確認/
  );

  const order = await service.submit(q.id, true);

  assert.equal(order.mode, "simulation");

  assert.equal(
    (await service.submit(q.id, true)).id,
    order.id
  );

  now += 31000;

  assert.equal(
    (await service.status(order.id)).status,
    "模擬已送達"
  );
});

// 2. 正式下單授權檢查
test("live orders require an explicitly configured channel", async () => {

  const service = createOrderService({
    config: {}
  });

  await assert.rejects(
    service.quote({
      ...input,
      mode: "live"
    }),
    /授權/
  );

  await assert.rejects(
    service.quote({
      ...input,
      quantity: 0
    }),
    /確認/
  );
});

// 3. 報價過期檢查
test("expired quotes cannot be submitted", async () => {

  let now = 1000;

  const service = createOrderService({
    config: {
      ENABLE_ORDER_SIMULATION: "1"
    },
    clock: () => now
  });

  const q = await service.quote(input);

  now += 300001;

  await assert.rejects(
    service.submit(q.id, true),
    /過期/
  );
});

// 4. 授權閘道及重複送單機制
test("authorized gateway receives confirmed quote and idempotency key", async () => {

  const calls = [];

  const service = createOrderService({
    config: {
      ORDER_GATEWAY_URL: "https://example.test",
      ORDER_GATEWAY_CHANNELS: "foodpanda"
    },

    clock: () => 1000,

    request: async (url, options) => {

      calls.push({
        url,
        body: options.body &&
          JSON.parse(options.body)
      });

      return {
        ok: true,

        json: async () =>
          url.endsWith("/quotes")
            ? {
                quoteId: "q1",
                total: 100,
                expiresAt:
                  new Date(60000).toISOString()
              }
            : {
                orderId: "o1",
                status: "已送出"
              }
      };
    }
  });

  const q = await service.quote({
    ...input,
    mode: "live"
  });

  const order = await service.submit(q.id, true);

  assert.equal(order.externalId, "o1");

  assert.equal(
    calls[1].body.quoteId,
    "q1"
  );

  assert.equal(
    calls[1].body.idempotencyKey,
    q.id
  );
});

// 5. 預設關閉模擬訂單
test("simulation is disabled by default", async () => {

  const service = createOrderService({
    config: {}
  });

  await assert.rejects(
    service.quote(input),
    /未開啟模擬/
  );
});

// ==============================
// 第二部分：訂單資料驗證測試
// ==============================

// 建立不會向外送平台發送請求的測試服務
function createValidationService() {

  return createOrderService({
    config: {},

    request: async () => {
      throw Error(
        "驗證階段不應呼叫外送平台"
      );
    }
  });
}

// 6. 缺少配送地址
test("缺少配送地址時拒絕訂單", async () => {

  const service = createValidationService();

  await assert.rejects(
    service.quote({
      ...input,
      mode: "live",
      address: ""
    }),
    /配送地址/
  );
});

// 7. 配送地址只有空格
test("配送地址只有空格時拒絕訂單", async () => {

  const service = createValidationService();

  await assert.rejects(
    service.quote({
      ...input,
      mode: "live",
      address: "   "
    }),
    /配送地址/
  );
});

// 8. 配送地址過短
test("配送地址過短時拒絕訂單", async () => {

  const service = createValidationService();

  await assert.rejects(
    service.quote({
      ...input,
      mode: "live",
      address: "桃園"
    }),
    /地址是否完整/
  );
});

// 9. 未選擇餐點
test("未選擇餐點時拒絕訂單", async () => {

  const service = createValidationService();

  await assert.rejects(
    service.quote({
      ...input,
      mode: "live",
      item: ""
    }),
    /選擇餐點/
  );
});

// 10. 不合法付款方式
test("付款方式不合法時拒絕訂單", async () => {

  const service = createValidationService();

  await assert.rejects(
    service.quote({
      ...input,
      mode: "live",
      payment: "未知付款"
    }),
    /付款方式/
  );
});

// 11. 不合法餐點數量
test("餐點數量不合法時拒絕訂單", async () => {

  const service = createValidationService();

  for (const quantity of [0, -1, 21, 1.5]) {

    await assert.rejects(
      service.quote({
        ...input,
        mode: "live",
        quantity
      }),
      /數量/
    );
  }
});

// 12. 未選擇店家
test("未選擇店家時拒絕訂單", async () => {

  const service = createValidationService();

  await assert.rejects(
    service.quote({
      ...input,
      mode: "live",
      shop: "",
      shopCode: ""
    }),
    /選擇的店家/
  );
});

// 13. 不支援的外送平台
test("不支援的外送平台應拒絕訂單", async () => {

  const service = createValidationService();

  await assert.rejects(
    service.quote({
      ...input,
      mode: "live",
      channel: "unknown"
    }),
    /外送平台/
  );
});

// ==============================
// 第三部分：訂單金額計算測試
// ==============================

// 14. 正常金額計算
test("正確計算餐點及相關費用", () => {

  const result = calculateOrderEstimate({
    unitPrice: 120,
    quantity: 2,
    deliveryFee: 30,
    serviceFee: 10,
    discount: 20
  });

  assert.equal(result.subtotal, 240);

  assert.equal(result.estimatedTotal, 260);
});

// 15. 未知外送費
test("未知外送費不應假設為零", () => {

  const result = calculateOrderEstimate({
    unitPrice: 120,
    quantity: 2,
    deliveryFee: null,
    serviceFee: 10,
    discount: 0
  });

  assert.equal(result.subtotal, 240);

  assert.equal(result.estimatedTotal, null);

  assert.ok(
    result.missingFees.includes("外送費")
  );
});

// 16. 免外送費
test("正確處理免外送費", () => {

  const result = calculateOrderEstimate({
    unitPrice: 100,
    quantity: 2,
    deliveryFee: 0,
    serviceFee: 0,
    discount: 0
  });

  assert.equal(result.estimatedTotal, 200);
});

// 17. 不合法餐點價格
test("不合法餐點價格應被拒絕", () => {

  assert.throws(
    () => calculateOrderEstimate({
      unitPrice: -100,
      quantity: 1
    }),
    /價格/
  );
});

// 18. 不合法餐點數量
test("不合法數量不應計算金額", () => {

  assert.throws(
    () => calculateOrderEstimate({
      unitPrice: 100,
      quantity: 0
    }),
    /數量/
  );
});

// 19. 訂單總額不得為負數
test("訂單總額不得為負數", () => {

  assert.throws(
    () => calculateOrderEstimate({
      unitPrice: 100,
      quantity: 1,
      deliveryFee: 0,
      serviceFee: 0,
      discount: 200
    }),
    /總金額/
  );
});

// ==============================
// D 模組：金額串接及確認測試
// ==============================

// 隔離測試閘道，不會連接真實外送平台
function createPriceGateway(priceBreakdown, total = 260) {

    return createOrderService({
      config: {
        ORDER_GATEWAY_URL: "https://example.test",
        ORDER_GATEWAY_CHANNELS: "foodpanda"
      },

      clock: () => 1000,

      request: async (url) => {

        if (url.endsWith("/quotes")) {
          return {
            ok: true,
            json: async () => ({
              quoteId: "test-quote",
              total,
              priceBreakdown,
              expiresAt: new Date(60000).toISOString()
            })
          };
        }

        if (url.endsWith("/orders")) {
          return {
            ok: true,
            json: async () => ({
              orderId: "test-order",
              status: "已送出"
            })
          };
        }

        throw Error("不預期的測試請求");
      }
    });
  }

  // 20. 正確處理平台報價及明細
  test("正式報價與金額明細一致", async () => {

    const service = createPriceGateway({
      unitPrice: 120,
      deliveryFee: 30,
      serviceFee: 10,
      discount: 20
    });

    const quote = await service.quote({
      ...input,
      quantity: 2,
      mode: "live"
    });

    assert.equal(quote.total, 260);
    assert.equal(quote.priceBreakdown.subtotal, 240);
    assert.equal(quote.priceBreakdown.estimatedTotal, 260);

    const review = service.getQuote(quote.id);

    assert.equal(review.priceBreakdown.estimatedTotal, 260);
    assert.equal(review.submitted, false);

    const order = await service.submit(quote.id, true);

    assert.equal(order.priceBreakdown.estimatedTotal, 260);
  });

  // 21. 金額不一致時拒絕報價
  test("金額明細與正式報價不一致時拒絕", async () => {

    const service = createPriceGateway({
      unitPrice: 120,
      deliveryFee: 30,
      serviceFee: 10,
      discount: 20
    }, 300);

    await assert.rejects(
      service.quote({
        ...input,
        quantity: 2,
        mode: "live"
      }),
      /金額明細與正式報價不一致/
    );
  });

  // 22. 平台未提供費用明細
  test("沒有金額明細時保留平台正式總額", async () => {

    const service = createPriceGateway(undefined);

    const quote = await service.quote({
      ...input,
      quantity: 2,
      mode: "live"
    });

    assert.equal(quote.total, 260);
    assert.equal(quote.priceBreakdown, null);
  });

  // 23. 未知費用不得視為零元
  test("平台缺少部分費用時標示待確認", async () => {

    const service = createPriceGateway({
      unitPrice: 120,
      deliveryFee: null,
      serviceFee: 10,
      discount: 20
    });

    const quote = await service.quote({
      ...input,
      quantity: 2,
      mode: "live"
    });

    assert.equal(quote.total, 260);
    assert.equal(quote.priceBreakdown.estimatedTotal, null);

    assert.ok(
      quote.priceBreakdown.missingFees.includes("外送費")
    );
  });

  // 24. 平台提供不合法的價格
  test("平台回傳負數價格時拒絕報價", async () => {

    const service = createPriceGateway({
      unitPrice: -120,
      deliveryFee: 30,
      serviceFee: 10,
      discount: 20
    });

    await assert.rejects(
      service.quote({
        ...input,
        quantity: 2,
        mode: "live"
      }),
      /價格/
    );
  });

  // 25. 必須收到明確的使用者確認
  test("非布林值的確認不得送出訂單", async () => {

    const service = createPriceGateway(undefined);

    const quote = await service.quote({
      ...input,
      mode: "live"
    });

    for (const confirmed of [false, "true", 1, null]) {

      await assert.rejects(
        service.submit(quote.id, confirmed),
        /確認/
      );
    }

    assert.equal(
      service.getQuote(quote.id).submitted,
      false
    );
  });

// ==============================
// 餐點客製化選項測試
// ==============================

// 26. 正確接收及保存餐點選項
test("餐點客製選項應傳遞至報價閘道並保留", async () => {

    let received;

    const service = createOrderService({
      config: {
        ORDER_GATEWAY_URL: "https://example.test",
        ORDER_GATEWAY_CHANNELS: "foodpanda"
      },

      clock: () => 1000,

      request: async (url, options) => {

        if (url.endsWith("/quotes")) {

          received = JSON.parse(options.body);

          return {
            ok: true,
            json: async () => ({
              quoteId: "q-test",
              total: 100,
              expiresAt: new Date(60000).toISOString()
            })
          };
        }

        return {
          ok: true,
          json: async () => ({
            orderId: "o-test",
            status: "已送出"
          })
        };
      }
    });

    const selection = {
      itemId: "drink-test",
      options: [
        {
          groupId: "sugar",
          optionId: "half",
          name: "半糖"
        },
        {
          groupId: "ice",
          optionId: "less",
          name: "少冰"
        }
      ]
    };

    const quote = await service.quote({
      ...input,
      mode: "live",
      ...selection
    });

    assert.equal(received.itemId, selection.itemId);
    assert.deepEqual(received.options, selection.options);
    assert.deepEqual(quote.options, selection.options);

    const order = await service.submit(quote.id, true);

    assert.deepEqual(order.options, selection.options);
  });

  // 27. 客製選項缺少餐點識別碼
  test("客製餐點缺少識別碼時拒絕報價", async () => {

    const service = createValidationService();

    await assert.rejects(
      service.quote({
        ...input,
        mode: "live",
        options: [
          {
            groupId: "sugar",
            optionId: "half",
            name: "半糖"
          }
        ]
      }),
      /餐點識別碼/
    );
  });

  // 28. 餐點選項資料不完整
  test("餐點選項資料不完整時拒絕訂單", async () => {

    const service = createValidationService();

    await assert.rejects(
      service.quote({
        ...input,
        mode: "live",
        itemId: "drink-test",
        options: [
          {
            groupId: "sugar",
            name: "半糖"
          }
        ]
      }),
      /餐點選項資料不完整/
    );
  });

  // 29. 重複選項檢查
  test("相同餐點選項不得重複加入", async () => {

    const service = createValidationService();

    const option = {
      groupId: "sugar",
      optionId: "half",
      name: "半糖"
    };

    await assert.rejects(
      service.quote({
        ...input,
        mode: "live",
        itemId: "drink-test",
        options: [option, option]
      }),
      /餐點選項重複/
    );
  });

// ==============================
// 訂單建立、重複送單與追蹤測試
// ==============================

function createLifecycleGateway({
    onSubmit,
    onStatus
  } = {}) {

    const calls = {
      quote: 0,
      submit: 0,
      status: 0
    };

    const service = createOrderService({
      config: {
        ORDER_GATEWAY_URL: "https://example.test",
        ORDER_GATEWAY_CHANNELS: "foodpanda"
      },

      clock: () => 1000,

      request: async (url) => {

        if (url.endsWith("/quotes")) {

          calls.quote++;

          return {
            ok: true,
            json: async () => ({
              quoteId: "test-quote",
              total: 150,
              expiresAt: new Date(60000).toISOString()
            })
          };
        }

        if (url.endsWith("/orders")) {

          calls.submit++;

          const result = onSubmit
            ? await onSubmit()
            : {
                orderId: "test-order",
                status: "已送出"
              };

          return {
            ok: true,
            json: async () => result
          };
        }

        if (url.endsWith("/orders/test-order")) {

          calls.status++;

          const result = onStatus
            ? await onStatus()
            : { status: "配送中" };

          return {
            ok: true,
            json: async () => result
          };
        }

        throw Error("不預期的測試請求");
      }
    });

    return { service, calls };
  }

  // 30. 完成訂單後不可重複送單
  test("相同報價重複確認只會送出一次訂單", async () => {

    const { service, calls } = createLifecycleGateway();

    const quote = await service.quote({
      ...input,
      mode: "live"
    });

    const first = await service.submit(quote.id, true);
    const second = await service.submit(quote.id, true);

    assert.equal(first.id, second.id);
    assert.equal(first.externalId, second.externalId);
    assert.equal(calls.submit, 1);
  });

  // 31. 防止同時重複確認
  test("同時重複點擊確認時阻止第二次送單", async () => {

    let release;

    const pending = new Promise(resolve => {
      release = resolve;
    });

    const { service, calls } = createLifecycleGateway({
      onSubmit: () => pending
    });

    const quote = await service.quote({
      ...input,
      mode: "live"
    });

    const first = service.submit(quote.id, true);

    try {

      await assert.rejects(
        service.submit(quote.id, true),
        /訂單處理中/
      );

      assert.equal(calls.submit, 1);

    } finally {

      release({
        orderId: "test-order",
        status: "已送出"
      });

      await first;
    }
  });

  // 32. 訂單建立失敗或網路中斷
  test("送單結果不明時禁止再次送出", async () => {

    const { service, calls } = createLifecycleGateway({
      onSubmit: async () => {
        throw Error("測試網路中斷");
      }
    });

    const quote = await service.quote({
      ...input,
      mode: "live"
    });

    await assert.rejects(
      service.submit(quote.id, true),
      /尚未確認/
    );

    assert.equal(
      service.getQuote(quote.id).submissionUncertain,
      true
    );

    await assert.rejects(
      service.submit(quote.id, true),
      /勿重複下單/
    );

    assert.equal(calls.submit, 1);

    await assert.rejects(
      service.status(quote.id),
      /找不到訂單/
    );
  });

  // 33. 平台未提供訂單編號
  test("平台缺少訂單編號時不得宣稱下單成功", async () => {

    const { service } = createLifecycleGateway({
      onSubmit: async () => ({
        status: "已送出"
      })
    });

    const quote = await service.quote({
      ...input,
      mode: "live"
    });

    await assert.rejects(
      service.submit(quote.id, true),
      /未回傳完整訂單確認/
    );

    assert.equal(
      service.getQuote(quote.id).submitted,
      false
    );
  });

  // 34. 查詢不存在的訂單
  test("查詢不存在的訂單時回傳錯誤", async () => {

    const { service, calls } = createLifecycleGateway();

    await assert.rejects(
      service.status("unknown-order"),
      /找不到訂單/
    );

    assert.equal(calls.status, 0);
  });

  // 35. 根據平台回傳更新訂單狀態
  test("正式訂單依平台回傳更新配送狀態", async () => {

    let platformStatus = "配送中";

    const { service, calls } = createLifecycleGateway({
      onStatus: async () => ({
        status: platformStatus
      })
    });

    const quote = await service.quote({
      ...input,
      mode: "live"
    });

    const order = await service.submit(quote.id, true);

    const first = await service.status(order.id);

    assert.equal(first.status, "配送中");

    platformStatus = "已送達";

    const second = await service.status(order.id);

    assert.equal(second.status, "已送達");
    assert.equal(calls.status, 2);
  });

  // 36. 平台無法提供訂單狀態
  test("平台狀態不明時不得自行編造配送結果", async () => {

    const { service } = createLifecycleGateway({
      onStatus: async () => ({})
    });

    const quote = await service.quote({
      ...input,
      mode: "live"
    });

    const order = await service.submit(quote.id, true);

    await assert.rejects(
      service.status(order.id),
      /目前無法確認平台訂單狀態/
    );
  });
