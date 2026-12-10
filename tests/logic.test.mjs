import test from "node:test";
import assert from "node:assert/strict";
import logic from "../logic.js";
const { rankDishes, applyFeedback, recordChoice, evaluateLocationReminder, resolveMealSchedule, createDialogueState, applyDialogueTurn } = logic;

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

test("conversation captures structured answers and preserves its step on off-topic replies", () => {
  let conversation = createDialogueState();
  let result = applyDialogueTurn(conversation, "飯類");
  conversation = result.state;
  assert.equal(conversation.step, "preferences");
  assert.equal(conversation.slots.mealType, "飯類");
  result = applyDialogueTurn(conversation, "今天天氣不錯");
  conversation = result.state;
  assert.equal(result.reason, "off-topic");
  assert.equal(conversation.step, "preferences");
  assert.equal(conversation.slots.mealType, "飯類");
  assert.equal(conversation.offTopicCount, 1);
  result = applyDialogueTurn(conversation, "不想吃麵");
  assert.equal(result.reason, "off-topic");
  assert.equal(result.state.step, "preferences");
  result = applyDialogueTurn(result.state, "清淡、少糖");
  conversation = result.state;
  assert.equal(conversation.step, "budget");
  assert.deepEqual(conversation.slots.preferences, ["清淡", "少糖"]);
});

test("conversation can skip, resume after reload, finish, and restart without losing the main flow", () => {
  let conversation = createDialogueState();
  conversation = applyDialogueTurn(conversation, "隨便").state;
  const resumed = JSON.parse(JSON.stringify(conversation));
  assert.equal(resumed.step, "preferences");
  conversation = applyDialogueTurn(resumed, "都可以").state;
  conversation = applyDialogueTurn(conversation, "沿用平常預算").state;
  assert.equal(conversation.step, "ready");
  assert.equal(applyDialogueTurn(conversation, "開始推薦").accepted, true);
  const restarted = applyDialogueTurn(conversation, "重來").state;
  assert.equal(restarted.step, "mealType");
  assert.equal(restarted.slots.mealType, null);
});
