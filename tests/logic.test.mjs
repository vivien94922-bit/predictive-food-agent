import test from "node:test";
import assert from "node:assert/strict";
import logic from "../logic.js";
const { rankDishes, applyFeedback } = logic;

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
  assert.ok(Math.abs(result.profile.soft["微甜"] - 0.15) < 1e-9);
  assert.deepEqual(result.profile.allergies, profile.allergies);
  assert.deepEqual(result.profile.avoid, profile.avoid);
  assert.match(result.message, /甜度偏好已降低/);
});
