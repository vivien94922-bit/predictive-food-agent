((root, factory) => {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.MealLogic = api;
})(globalThis, () => {
const mealTypeTerms = {
  飯類: ["飯", "丼", "燉飯", "便當"],
  麵食: ["麵"],
  輕食: ["沙拉", "三明治"]
};

function rankDishes(dishes, profile, options = {}) {
  const { selectedPreferences = [], rotation = 0 } = options;
  const excluded = [...(profile.allergies || []), ...(profile.avoid || [])];
  const preferences = { ...(profile.soft || {}) };
  selectedPreferences.forEach((key) => {
    preferences[key] = Math.max(preferences[key] || 0, 0.72);
  });
  const allowedTypes = mealTypeTerms[profile.mealType];
  const ranked = dishes
    .filter((dish) => dish.price <= profile.budget)
    .filter((dish) => !dish.allergens.some((allergen) => excluded.includes(allergen)))
    .filter((dish) => !(profile.noSpicy && dish.spicy))
    .filter((dish) => !allowedTypes || allowedTypes.some((term) => dish.name.includes(term)))
    .map((dish) => {
      const hits = dish.tags.filter((tag) => (preferences[tag] || 0) >= 0.35)
        .map((tag) => ({ tag, weight: preferences[tag] }));
      const taste = hits.reduce((sum, item) => sum + item.weight, 0) / Math.max(1, hits.length);
      const price = Math.max(0, 1 - (dish.price / profile.budget) * (0.5 + (profile.priceSensitivity || 0) * 0.35));
      const time = Math.max(0, 1 - dish.eta / 60);
      const timeWeight = 0.2 + (profile.soft?.快速送達 || 0) * 0.25;
      const dishSignals = (profile.dishFeedback || []).filter((item) => item.dishId === dish.id);
      const penalty = dishSignals.reduce((sum, item) => sum + (item.reason === "不喜歡口感" ? 0.12 : item.reason === "份量不合" ? 0.08 : 0), 0);
      return { ...dish, score: Math.round(Math.max(0, taste * (0.8 - timeWeight) + price * 0.25 + time * timeWeight - penalty) * 100), hits: hits.sort((a, b) => b.weight - a.weight).map((item) => item.tag) };
    })
    .sort((a, b) => b.score - a.score);
  if (!ranked.length) return [];
  const start = rotation % ranked.length;
  return [...ranked.slice(start), ...ranked.slice(0, start)].slice(0, 3);
}

function applyFeedback(profile, reason, dishId = null, rating = 0, note = "") {
  const next = { ...profile, soft: { ...(profile.soft || {}) }, dishFeedback: [...(profile.dishFeedback || [])] };
  const messages = {
    太甜: "甜度偏好已降低，會少推薦偏甜的餐點。",
    太貴: "價格敏感度已提高，會優先推薦更符合預算的選項。",
    太慢: "等待時間偏好已調低，會優先推薦較快送達的餐點。",
    不夠清淡: "清淡偏好已提高，會更優先推薦清爽餐點。",
    不喜歡口感: "已記下這次的口感回饋，相關品項會降低排序。",
    份量不合: "已記下你對份量的回饋，之後會優先找更合適的餐點。"
  };
  if (reason === "太甜") next.soft["微甜"] = Math.max(0, (next.soft["微甜"] ?? 0.1) - 0.2);
  if (reason === "不夠清淡") next.soft["清淡"] = Math.min(1, (next.soft["清淡"] ?? 0.5) + 0.2);
  if (reason === "太貴") next.priceSensitivity = Math.min(1, (next.priceSensitivity || 0) + 0.25);
  if (reason === "太慢") next.soft["快速送達"] = Math.min(1, (next.soft["快速送達"] || 0) + 0.25);
  if (["不喜歡口感", "份量不合"].includes(reason) && dishId !== null) next.dishFeedback.push({ dishId, reason });
  next.feedbackHistory = [...(next.feedbackHistory || []), { reason, dishId, rating, note, createdAt: new Date().toISOString() }];
  return { profile: next, message: messages[reason] || "已記下這次回饋，之後會參考你的評價調整推薦。" };
}
function recordChoice(profile, dish) {
  const next = { ...profile, soft: { ...(profile.soft || {}) }, choiceCounts: { ...(profile.choiceCounts || {}) } };
  const learned = [];
  for (const tag of dish.tags || []) {
    next.choiceCounts[tag] = (next.choiceCounts[tag] || 0) + 1;
    if (next.choiceCounts[tag] === 3) {
      next.soft[tag] = Math.min(1, (next.soft[tag] || 0) + 0.1);
      learned.push(tag);
    }
  }
  return { profile: next, learned };
}

function evaluateLocationReminder(settings, event, now = Date.now()) {
  if (!settings?.enabled) return { triggered: false, reason: "disabled" };
  if (settings.permission !== "granted") return { triggered: false, reason: "permission" };
  if (settings.event !== event?.type) return { triggered: false, reason: "event-mismatch" };
  if ((event.stableMinutes || 0) < 2) return { triggered: false, reason: "unstable" };
  if (["ate", "skipped"].includes(settings.alarmStatus)) return { triggered: false, reason: "alarm-closed" };
  const lastTriggeredAt = Number(settings.lastTriggeredAt || 0);
  if (now - lastTriggeredAt < 30 * 60 * 1000) return { triggered: false, reason: "cooldown" };
  return { triggered: true, reason: "matched" };
}
return { rankDishes, applyFeedback, recordChoice, evaluateLocationReminder };
});
