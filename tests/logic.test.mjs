import test from "node:test";
import assert from "node:assert/strict";
import logic from "../logic.js";
const { rankDishes, rankDishesForRequest, diagnoseEmptyRecommendations, normalizeDishCatalog, resolveDishCatalog, applyFeedback, recordChoice, createSimulatedOrder, transitionSimulatedOrder, simulatedOrderStates, evaluateLocationReminder, resolveMealSchedule, parseRejectedPreferences, buildRecommendationExplanation, authorizeMealAction } = logic;

const profile = { budget: 200, allergies: ["花生"], avoid: ["羊肉"], noSpicy: true, mealType: "不限", soft: { 清淡: 0.8, 熱食: 0.7, 微甜: 0.5 } };
const sampleDishes = [
  { id: 1, name: "清淡雞肉飯", price: 160, eta: 20, allergens: [], spicy: false, tags: ["清淡", "熱食"] },
  { id: 2, name: "花生醬三明治", price: 100, eta: 10, allergens: ["花生"], spicy: false, tags: ["微甜"] },
  { id: 3, name: "辣羊肉麵", price: 180, eta: 20, allergens: [], spicy: true, tags: ["熱食"] },
  { id: 4, name: "甜醬雞丼", price: 190, eta: 25, allergens: [], spicy: false, tags: ["微甜"] },
  { id: 5, name: "昂貴鮭魚飯", price: 240, eta: 25, allergens: [], spicy: false, tags: ["清淡"] }
];

test("hard constraints filter allergies, avoided foods, spice, and over-budget items", () => {
  assert.deepEqual(rankDishes(sampleDishes, profile).map((dish) => dish.id).sort(), [1, 4]);
});

test("avoid lists also match dish names when the ingredient is not in the allergen field", () => {
  const lamb = [{ id: 31, name: "麻辣羊肉鍋", price: 180, eta: 25, allergens: [], spicy: false, tags: [] }];
  assert.deepEqual(rankDishes(lamb, { ...profile, noSpicy: false, avoid: ["羊肉"] }), []);
});

test("hard constraints exclude closed shops and user-selected distance overflow", () => {
  const candidates = [
    { id: 11, name: "近店便當", price: 120, eta: 20, distanceKm: 0.7, openNow: true, allergens: [], spicy: false, tags: [] },
    { id: 12, name: "遠店便當", price: 120, eta: 20, distanceKm: 1.6, openNow: true, allergens: [], spicy: false, tags: [] },
    { id: 13, name: "已打烊便當", price: 120, eta: 20, distanceKm: 0.4, openNow: false, allergens: [], spicy: false, tags: [] }
  ];
  assert.deepEqual(rankDishes(candidates, { ...profile, maxDistanceKm: 1 }).map((dish) => dish.id), [11]);
  assert.deepEqual(rankDishes(candidates, { ...profile, maxDistanceKm: null }).map((dish) => dish.id), [11, 12]);
});

test("distance acts as a soft ranking weight when no maximum distance is set", () => {
  const candidates = [
    { id: 21, name: "近店", price: 120, eta: 20, distanceKm: 0.3, openNow: true, allergens: [], spicy: false, tags: [] },
    { id: 22, name: "遠店", price: 120, eta: 20, distanceKm: 2.4, openNow: true, allergens: [], spicy: false, tags: [] }
  ];
  assert.equal(rankDishes(candidates, { ...profile, maxDistanceKm: null })[0].id, 21);
});

test("soft preference strength changes ranking without changing hard constraints", () => {
  const before = rankDishes(sampleDishes, profile);
  const afterProfile = { ...profile, soft: { ...profile.soft, 微甜: 0.95, 清淡: 0.1, 熱食: 0.1 } };
  const after = rankDishes(sampleDishes, afterProfile);
  assert.equal(before[0].id, 1);
  assert.equal(after[0].id, 4);
  assert.ok(after.every((dish) => ![2, 3, 5].includes(dish.id)));
});

test("empty feasible set returns an empty list", () => {
  assert.deepEqual(rankDishes(sampleDishes, { ...profile, budget: 50 }), []);
});

test("explicit sweetness feedback lowers only soft sweetness preference", () => {
  const result = applyFeedback(profile, "太甜");
  assert.ok(Math.abs(result.profile.soft["微甜"] - 0.3) < 1e-9);
  assert.deepEqual(result.profile.allergies, profile.allergies);
  assert.deepEqual(result.profile.avoid, profile.avoid);
  assert.match(result.message, /甜度偏好已降低/);
});

test("feedback is recorded, and price, wait, texture, and portion feedback affect recommendations", () => {
  const base = { ...profile, soft: { ...profile.soft }, dishFeedback: [] };
  const expensive = applyFeedback(base, "太貴", 1, 2, "價格超出預期").profile;
  assert.equal(expensive.priceSensitivity, 0.25);
  assert.equal(expensive.feedbackHistory[0].dishId, 1);
  assert.equal(expensive.feedbackHistory[0].note, "價格超出預期");
  const slow = applyFeedback(base, "太慢", 1).profile;
  assert.equal(slow.soft.快速送達, 0.25);
  const texture = applyFeedback(base, "不喜歡口感", 1).profile;
  assert.ok(rankDishes(sampleDishes, texture).find(x => x.id === 1).score < rankDishes(sampleDishes, base).find(x => x.id === 1).score);
  const portion = applyFeedback(base, "份量不合", 1).profile;
  assert.ok(rankDishes(sampleDishes, portion).find(x => x.id === 1).score < rankDishes(sampleDishes, base).find(x => x.id === 1).score);
});

test("only repeated deliberate dish selections gradually strengthen taste preferences", () => {
  const dish = { tags: ["清淡"] };
  let current = { ...profile, soft: { ...profile.soft }, choiceCounts: {} };
  current = recordChoice(current, dish).profile;
  current = recordChoice(current, dish).profile;
  assert.equal(current.soft.清淡, profile.soft.清淡);
  current = recordChoice(current, dish).profile;
  assert.equal(current.soft.清淡, profile.soft.清淡 + 0.1);
});

test("simulated order follows the four legal statuses and stops at delivered", () => {
  assert.deepEqual(simulatedOrderStates, ["已送出", "商家接單", "外送員取餐", "送達"]);
  let order = createSimulatedOrder(42);
  assert.equal(order.status, "已送出");
  for (const expected of simulatedOrderStates.slice(1)) {
    const transition = transitionSimulatedOrder(order);
    assert.equal(transition.accepted, true);
    order = transition.order;
    assert.equal(order.status, expected);
  }
  const completed = transitionSimulatedOrder(order);
  assert.equal(completed.accepted, false);
  assert.equal(completed.reason, "already-delivered");
  assert.deepEqual(order.history, simulatedOrderStates);
  assert.equal(transitionSimulatedOrder({ status: "外送中" }).reason, "invalid-order");
});

test("agent policy requires user choice, consent, and confirmation for higher-impact actions", () => {
  assert.deepEqual(authorizeMealAction("create-simulated-order", { explicitSelection: false, verifiedCandidate: true }), { allowed: false, reason: "user-selection-required" });
  assert.equal(authorizeMealAction("create-simulated-order", { explicitSelection: true, verifiedCandidate: true }).allowed, true);
  assert.equal(authorizeMealAction("place-real-order", { verifiedCandidate: true }).reason, "confirmation-required");
  assert.equal(authorizeMealAction("place-real-order", { userConfirmed: true, verifiedCandidate: true }).allowed, true);
  assert.equal(authorizeMealAction("place-real-order", { userConfirmed: true, verifiedCandidate: false }).reason, "candidate-not-verified");
  assert.equal(authorizeMealAction("read-location", { permissions: { location: "denied" } }).reason, "permission-required");
  assert.equal(authorizeMealAction("read-location", { permissions: { location: "granted" } }).allowed, true);
  assert.equal(authorizeMealAction("read-calendar", { permissions: { calendar: "granted" } }).allowed, true);
  assert.equal(authorizeMealAction("read-calendar", { permissions: { calendar: "not-requested" } }).reason, "permission-required");
  assert.equal(authorizeMealAction("run-arbitrary-browser-script").reason, "action-not-allowlisted");
});

test("spicy food is allowed unless the user explicitly sets noSpicy", () => {
  const spicyDish = [sampleDishes[2]];
  assert.equal(rankDishes(spicyDish, { ...profile, avoid: [], noSpicy: false })[0].id, 3);
  assert.deepEqual(rankDishes(spicyDish, { ...profile, avoid: [], noSpicy: true }), []);
});

test("location reminder requires opt-in, permission, matching stable event, and an open alarm", () => {
  const base = { enabled: true, permission: "granted", event: "arrive-work", alarmStatus: "pending", lastTriggeredAt: 0 };
  assert.equal(evaluateLocationReminder({ ...base, enabled: false }, { type: "arrive-work", stableMinutes: 2 }).reason, "disabled");
  assert.equal(evaluateLocationReminder({ ...base, permission: "denied" }, { type: "arrive-work", stableMinutes: 2 }).reason, "permission");
  assert.equal(evaluateLocationReminder(base, { type: "leave-home", stableMinutes: 2 }).reason, "event-mismatch");
  assert.equal(evaluateLocationReminder(base, { type: "arrive-work", stableMinutes: 1 }).reason, "unstable");
  assert.equal(evaluateLocationReminder({ ...base, alarmStatus: "skipped" }, { type: "arrive-work", stableMinutes: 2 }).reason, "alarm-closed");
  assert.equal(evaluateLocationReminder(base, { type: "arrive-work", stableMinutes: 2 }, 1_800_000).triggered, true);
});

test("location reminder enforces a 30 minute cooldown after a trigger", () => {
  const settings = { enabled: true, permission: "granted", event: "arrive-work", alarmStatus: "pending", lastTriggeredAt: 1_000_000 };
  assert.equal(evaluateLocationReminder(settings, { type: "arrive-work", stableMinutes: 2 }, 1_000_000 + 29 * 60_000).reason, "cooldown");
  assert.equal(evaluateLocationReminder(settings, { type: "arrive-work", stableMinutes: 2 }, 1_000_000 + 30 * 60_000).triggered, true);
});

test("first-use meal schedule uses the suggested Taiwan meal windows", () => {
  assert.deepEqual(resolveMealSchedule({}), {
    breakfast: { label: "早餐", start: "07:00", end: "09:00" },
    lunch: { label: "午餐", start: "12:00", end: "13:00" },
    dinner: { label: "晚餐", start: "18:00", end: "20:00" },
    lateNight: { label: "宵夜", start: "21:30", end: "01:00" }
  });
});

test("custom meal windows take priority and sparse meal history uses a warmup range", () => {
  const inferred = resolveMealSchedule({ mealHistory: [{ meal: "lunch", time: "12:10", dayType: "weekday" }, { meal: "lunch", time: "12:40", dayType: "weekday" }, { meal: "lunch", time: "15:00", dayType: "weekend" }] }, { dayType: "weekday" });
  assert.deepEqual({ start: inferred.lunch.start, end: inferred.lunch.end }, { start: "11:55", end: "12:55" });
  assert.equal(inferred.lunch.inferred, true);
  assert.equal(inferred.lunch.rangeMethod, "warmup");
  assert.equal(inferred.lunch.sampleCount, 2);
  assert.equal(inferred.lunch.dayType, "weekday");
  assert.deepEqual({ start: inferred.dinner.start, end: inferred.dinner.end }, { start: "18:00", end: "20:00" });
  const custom = resolveMealSchedule({ mealScheduleCustomized: true, mealSchedule: { lunch: { label: "午餐", start: "11:00", end: "12:00" } } });
  assert.equal(custom.lunch.start, "11:00");
});

test("meal-time medians and IQR are conditional on weekday or weekend and ignore old records", () => {
  const now = new Date("2026-12-10T20:00:00Z");
  const records = [
    ...["12:00", "12:10", "12:20", "12:30"].map((time, i) => ({ meal: "lunch", time, dayType: "weekday", dayKey: `2026-12-0${i + 1}`, createdAt: `2026-12-0${i + 1}T12:30:00Z` })),
    ...["14:00", "14:10", "14:20", "14:30"].map((time, i) => ({ meal: "lunch", time, dayType: "weekend", dayKey: `2026-11-${15 + i}`, createdAt: `2026-11-${15 + i}T14:30:00Z` })),
    { meal: "lunch", time: "10:00", dayType: "weekday", dayKey: "2026-10-01", createdAt: "2026-10-01T10:30:00Z" }
  ];
  const weekday = resolveMealSchedule({ mealHistory: records }, { now, dayType: "weekday" }).lunch;
  const weekend = resolveMealSchedule({ mealHistory: records }, { now, dayType: "weekend" }).lunch;
  assert.equal(weekday.prediction, "12:15");
  assert.deepEqual({ start: weekday.start, end: weekday.end, count: weekday.sampleCount, group: weekday.dayType }, { start: "12:08", end: "12:23", count: 4, group: "weekday" });
  assert.equal(weekend.prediction, "14:15");
  assert.equal(weekend.dayType, "weekend");
});

test("meal-time prediction combines historical median and today's prior meal interval at 40/60", () => {
  const mealHistory = [];
  for (let day = 1; day <= 4; day++) {
    const date = `2026-12-0${day}`;
    mealHistory.push({ meal: "lunch", time: "12:30", dayType: "weekday", dayKey: date, createdAt: `${date}T12:30:00Z` });
    mealHistory.push({ meal: "dinner", time: "18:30", dayType: "weekday", dayKey: date, createdAt: `${date}T18:30:00Z` });
  }
  mealHistory.push({ meal: "lunch", time: "13:00", dayType: "weekday", dayKey: "2026-12-10", createdAt: "2026-12-10T13:00:00Z" });
  const dinner = resolveMealSchedule({ mealHistory }, { now: new Date("2026-12-10T20:00:00Z"), dayType: "weekday", dateKey: "2026-12-10" }).dinner;
  assert.equal(dinner.prediction, "18:48");
  assert.equal(dinner.intervalMedian, 360);
  assert.equal(dinner.start, "18:48");
});

test("new food preferences are parsed only as a rejection recovery input", () => {
  assert.deepEqual(parseRejectedPreferences("清淡一點的雞肉麵"), {
    mealType: "麵食", preferences: ["清淡"], requiredTerms: ["雞肉"], requireSpicy: false
  });
  const oilyMeal = parseRejectedPreferences("前一餐吃太油，想吃清爽一點");
  assert.deepEqual(oilyMeal.preferences, ["清淡", "少油"]);
  assert.equal(oilyMeal.mealType, null);
  assert.equal(parseRejectedPreferences("我三個都不要想吃辣的").requireSpicy, true);
  assert.equal(parseRejectedPreferences("不想吃辣").requireSpicy, false);
});

test("rejection request for spicy food filters out non-spicy dishes", () => {
  const spicyDishes = [
    { id: 51, name: "辣雞肉麵", price: 160, eta: 20, distanceKm: 0.5, reviewRating: 4.7, allergens: [], spicy: true, openNow: true, tags: ["辣味"], ingredients: ["雞肉"] },
    { id: 52, name: "辣牛肉飯", price: 170, eta: 24, distanceKm: 0.8, reviewRating: 4.5, allergens: [], spicy: true, openNow: true, tags: ["辣味"], ingredients: ["牛肉"] },
    { id: 54, name: "椒麻雞腿飯", price: 175, eta: 21, distanceKm: 0.6, reviewRating: 4.6, allergens: [], spicy: true, openNow: true, tags: ["辣味"], ingredients: ["雞肉"] },
    { id: 53, name: "清淡雞肉飯", price: 150, eta: 18, distanceKm: 0.4, reviewRating: 4.9, allergens: [], spicy: false, openNow: true, tags: ["清淡"], ingredients: ["雞肉"] }
  ];
  const parsed = parseRejectedPreferences("我三個都不要，想吃辣的", spicyDishes);
  assert.equal(parsed.requireSpicy, true);
  assert.ok(parsed.preferences.includes("辣味"));
  assert.deepEqual(rankDishes(spicyDishes, { ...profile, noSpicy: false }, { requireSpicy: parsed.requireSpicy, selectedPreferences: parsed.preferences }).map(dish => dish.id).sort(), [51, 52, 54]);
  assert.deepEqual(rankDishes(spicyDishes, profile, { requireSpicy: parsed.requireSpicy }), []);
});

test("shop review rating contributes to recommendation order", () => {
  const sameMeal = [
    { id: 61, name: "雞肉飯甲店", price: 150, eta: 20, distanceKm: 0.5, reviewRating: 3.5, allergens: [], spicy: false, openNow: true, tags: [], ingredients: [] },
    { id: 62, name: "雞肉飯乙店", price: 150, eta: 20, distanceKm: 0.5, reviewRating: 4.9, allergens: [], spicy: false, openNow: true, tags: [], ingredients: [] }
  ];
  assert.equal(rankDishes(sameMeal, { ...profile, noSpicy: false })[0].id, 62);
});

test("score output is deterministic and malformed catalog rows do not crash ranking", () => {
  const tied = [
    { id: 2, name: "同分餐點乙", price: 150, eta: 20, distanceKm: 0.5, reviewRating: 4.5, openNow: true },
    { id: 1, name: "同分餐點甲", price: 150, eta: 20, distanceKm: 0.5, reviewRating: 4.5, openNow: true },
    { id: 3, name: "缺價格餐點", eta: 10 }
  ];
  const firstRun = rankDishes(tied, { ...profile, noSpicy: false, budget: 200 });
  const secondRun = rankDishes(tied, { ...profile, noSpicy: false, budget: 200 });
  assert.deepEqual(firstRun.map(dish => dish.id), [1, 2]);
  assert.deepEqual(firstRun, secondRun);
  assert.ok(firstRun.every(dish => Number.isFinite(dish.score) && dish.score >= 0 && dish.score <= 100));
  const extremeWeights = rankDishes(tied, { ...profile, noSpicy: false, budget: 200, priceSensitivity: -20, soft: { 清淡: 100 } });
  assert.ok(extremeWeights.every(dish => dish.score >= 0 && dish.score <= 100));
  assert.deepEqual(rankDishes(null, profile), []);
});

test("empty strict matches return safe nearby alternatives without relaxing safety filters", () => {
  const menu = [
    { id: 81, name: "雞肉麵", price: 150, eta: 20, distanceKm: 0.4, openNow: true, allergens: [], ingredients: ["雞肉"], tags: [], spicy: false },
    { id: 82, name: "雞肉飯", price: 160, eta: 20, distanceKm: 0.5, openNow: true, allergens: [], ingredients: ["雞肉"], tags: [], spicy: false },
    { id: 83, name: "雞肉湯", price: 140, eta: 20, distanceKm: 0.6, openNow: true, allergens: [], ingredients: ["雞肉"], tags: [], spicy: false }
  ];
  const result = rankDishesForRequest(menu, { ...profile, noSpicy: false, budget: 200, mealType: "麵食", maxDistanceKm: 1 }, { requiredTerms: ["鮭魚"] });
  assert.equal(result.broadened, true);
  assert.equal(result.dishes.length, 3);
  assert.ok(result.dishes.every(dish => dish.price <= 200 && dish.distanceKm <= 1 && dish.openNow));
  assert.deepEqual(rankDishesForRequest(menu, { ...profile, allergies: ["雞肉"], noSpicy: false }, { requiredTerms: ["鮭魚"] }).dishes, []);
});

test("dish catalog uses live data when available and falls back to simulated data otherwise", async () => {
  const mock = [{ id: "m1", name: "模擬雞肉飯", price: 150, tags: ["熱食"], allergens: [], ingredients: ["雞肉"], openNow: true }];
  const noApi = await resolveDishCatalog(null, mock);
  assert.equal(noApi.source, "demo");
  assert.equal(noApi.reason, "no-api");
  assert.equal(noApi.dishes[0].shop, "附近店家");
  const live = await resolveDishCatalog({ getDishes: async () => [{ id: "a1", name: "API 雞肉飯", price: 180, allergens: [], ingredients: ["雞肉"], openNow: true }] }, mock);
  assert.equal(live.source, "api");
  assert.equal(live.dishes[0].name, "API 雞肉飯");
  const failed = await resolveDishCatalog({ getDishes: async () => { throw new Error("offline"); } }, mock);
  assert.equal(failed.source, "demo");
  assert.equal(failed.reason, "api-error");
  assert.equal(normalizeDishCatalog([{ name: "缺價格", allergens: [], ingredients: [], openNow: true }]).length, 0);
  assert.equal(normalizeDishCatalog([{ name: "缺少安全資料", price: 100, openNow: true }]).length, 0);
});

test("empty-result diagnostics name the first blocking constraint without changing it", () => {
  const menu = [{ id: 91, name: "雞肉麵", price: 160, eta: 20, distanceKm: 0.6, openNow: true, allergens: ["芝麻"], ingredients: ["雞肉"], tags: [], spicy: false }];
  assert.equal(diagnoseEmptyRecommendations([], profile).reason, "no-data");
  assert.equal(diagnoseEmptyRecommendations(menu, { ...profile, budget: 100 }).reason, "budget");
  assert.equal(diagnoseEmptyRecommendations(menu, { ...profile, allergies: ["芝麻"] }).reason, "dietary");
  assert.equal(diagnoseEmptyRecommendations([{ ...menu[0], safetyVerified: false }], profile).reason, "dietary-data");
  assert.equal(diagnoseEmptyRecommendations([{ ...menu[0], openNow: false }], { ...profile, noSpicy: false }).reason, "closed");
  assert.equal(diagnoseEmptyRecommendations(menu, { ...profile, noSpicy: false, maxDistanceKm: 0.3 }).reason, "distance");
});

test("explicit spicy request overrides saved no-spicy preference for this meal and fills three safely", () => {
  const spicyDishes = [
    { id: 71, name: "辣雞肉麵", price: 160, eta: 20, distanceKm: 0.5, reviewRating: 4.7, allergens: [], spicy: true, openNow: true, tags: ["辣味"], ingredients: ["雞肉"] },
    { id: 72, name: "椒麻雞腿飯", price: 175, eta: 21, distanceKm: 0.6, reviewRating: 4.6, allergens: [], spicy: true, openNow: true, tags: ["辣味"], ingredients: ["雞肉"] },
    { id: 73, name: "辣牛肉飯", price: 170, eta: 24, distanceKm: 0.8, reviewRating: 4.5, allergens: [], spicy: true, openNow: true, tags: ["辣味"], ingredients: ["牛肉"] },
    { id: 74, name: "辣羊肉鍋", price: 180, eta: 25, distanceKm: 0.8, reviewRating: 4.9, allergens: [], spicy: true, openNow: true, tags: ["辣味"], ingredients: ["羊肉"] }
  ];
  const options = { requireSpicy: true, requiredTerms: ["雞肉"], selectedPreferences: ["辣味"] };
  const result = rankDishesForRequest(spicyDishes, profile, options);
  assert.equal(result.broadened, true);
  assert.equal(result.dishes.length, 3);
  assert.ok(result.dishes.every(dish => dish.spicy));
  assert.ok(!result.dishes.some(dish => dish.ingredients.includes("羊肉")));
  assert.ok(result.dishes.some(dish => dish.ingredients.includes("雞肉")));
});

test("rejection filters to the requested food while retaining safety constraints", () => {
  const parsed = parseRejectedPreferences("雞肉飯");
  const results = rankDishes(sampleDishes, profile, { requiredTerms: parsed.requiredTerms });
  assert.deepEqual(results.map(dish => dish.id), [1]);
  assert.equal(rankDishes(sampleDishes, { ...profile, allergies: ["花生", "雞肉"] }, { requiredTerms: parsed.requiredTerms }).length, 0);
});

test("recommendation explanation refers to saved preferences, feedback, or the new request", () => {
  assert.match(buildRecommendationExplanation(profile), /清淡/);
  assert.match(buildRecommendationExplanation({ ...profile, feedbackHistory: [{ reason: "太油" }] }), /上一餐回饋覺得太油/);
  assert.match(buildRecommendationExplanation(profile, { userRequest: "清淡雞肉麵" }), /清淡雞肉麵/);
});

test("simple meal rating is stored and a negative response lowers that dish", () => {
  const good = applyFeedback(profile, "", 1, 5).profile;
  assert.equal(good.feedbackHistory.at(-1).rating, 5);
  const poor = applyFeedback(profile, "", 1, 1).profile;
  assert.equal(poor.dishFeedback.at(-1).reason, "整體不合口味");
  assert.ok(rankDishes(sampleDishes, poor).find(dish => dish.id === 1).score < rankDishes(sampleDishes, profile).find(dish => dish.id === 1).score);
});

test("positive meal feedback updates taste weights and changes the next recommendation ranking", () => {
  const alternatives = [
    { id: "light", name: "清淡雞肉飯", price: 150, eta: 20, distanceKm: 0.5, reviewRating: 4.5, allergens: [], spicy: false, openNow: true, tags: ["清淡"], ingredients: ["雞肉"] },
    { id: "japanese", name: "日式雞肉飯", price: 150, eta: 20, distanceKm: 0.5, reviewRating: 4.5, allergens: [], spicy: false, openNow: true, tags: ["日式"], ingredients: ["雞肉"] }
  ];
  const beforeProfile = { budget: 200, allergies: [], avoid: [], noSpicy: false, mealType: "不限", soft: { 清淡: 0.4, 日式: 0.6 } };
  const before = rankDishes(alternatives, beforeProfile);
  assert.equal(before[0].id, "japanese");
  const learned = applyFeedback(beforeProfile, "", "light", 5, "", ["清淡"]).profile;
  const after = rankDishes(alternatives, learned);
  assert.equal(learned.soft.清淡, 0.65);
  assert.deepEqual(learned.feedbackHistory.at(-1).updatedTags, ["清淡"]);
  assert.equal(after[0].id, "light");
  assert.notDeepEqual(after.map(dish => dish.id), before.map(dish => dish.id));
  const negative = applyFeedback(beforeProfile, "", "light", 1, "", ["清淡"]).profile;
  assert.ok(Math.abs(negative.soft.清淡 - 0.15) < 1e-9);
  assert.ok(rankDishes(alternatives, negative).find(dish => dish.id === "light").score < before.find(dish => dish.id === "light").score);
});
