import test from "node:test";
import assert from "node:assert/strict";
import logic from "../logic.js";
const { rankDishes, applyFeedback, recordChoice, evaluateLocationReminder, resolveMealSchedule } = logic;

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

test("custom meal windows take priority and meal history adjusts only recorded meals", () => {
  const inferred = resolveMealSchedule({ mealHistory: [{ meal: "lunch", time: "12:10" }, { meal: "lunch", time: "12:40" }] });
  assert.deepEqual({ start: inferred.lunch.start, end: inferred.lunch.end }, { start: "12:10", end: "13:10" });
  assert.equal(inferred.lunch.inferred, true);
  assert.deepEqual({ start: inferred.dinner.start, end: inferred.dinner.end }, { start: "18:00", end: "20:00" });
  const custom = resolveMealSchedule({ mealScheduleCustomized: true, mealSchedule: { lunch: { label: "午餐", start: "11:00", end: "12:00" } } });
  assert.equal(custom.lunch.start, "11:00");
});
