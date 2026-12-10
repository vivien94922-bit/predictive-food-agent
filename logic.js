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
  const weights = { taste: 0.45, price: 0.2, time: 0.15, distance: 0.2, ...(profile.rankingWeights || {}) };
  if ((preferences["快速送達"] || 0) > 0) { const extra = Math.min(0.1, preferences["快速送達"] * 0.1); weights.time += extra; weights.taste -= extra; }
  const weightTotal = Object.values(weights).reduce((sum, value) => sum + Math.max(0, value), 0) || 1;
  const ranked = dishes
    .filter((dish) => dish.price <= profile.budget)
    .filter((dish) => !dish.allergens.some((allergen) => excluded.includes(allergen)))
    .filter((dish) => ![...(profile.avoid || []), ...(profile.allergies || [])].some((term) => [dish.name, ...(dish.ingredients || []), ...(dish.tags || [])].some(value => String(value).includes(term))))
    .filter((dish) => !(profile.noSpicy && dish.spicy))
    .filter((dish) => dish.openNow !== false)
    .filter((dish) => profile.maxDistanceKm == null || Number.parseFloat(dish.distanceKm ?? dish.distance) <= profile.maxDistanceKm)
    .filter((dish) => !allowedTypes || allowedTypes.some((term) => dish.name.includes(term)))
    .map((dish) => {
      const hits = dish.tags.filter((tag) => (preferences[tag] || 0) >= 0.35)
        .map((tag) => ({ tag, weight: preferences[tag] }));
      const taste = hits.reduce((sum, item) => sum + item.weight, 0) / Math.max(1, hits.length);
      const price = Math.max(0, 1 - (dish.price / profile.budget) * (0.5 + (profile.priceSensitivity || 0) * 0.35));
      const time = Math.max(0, 1 - dish.eta / 60);
      const distanceKm = Number.parseFloat(dish.distanceKm ?? dish.distance) || 0;
      const distance = Math.max(0, 1 - distanceKm / 3);
      const dishSignals = (profile.dishFeedback || []).filter((item) => item.dishId === dish.id);
      const penalty = dishSignals.reduce((sum, item) => sum + (item.reason === "不喜歡口感" ? 0.12 : item.reason === "份量不合" ? 0.08 : 0), 0);
      const weightedScore = (taste * weights.taste + price * weights.price + time * weights.time + distance * weights.distance) / weightTotal;
      return { ...dish, distanceKm, score: Math.round(Math.max(0, weightedScore - penalty) * 100), hits: hits.sort((a, b) => b.weight - a.weight).map((item) => item.tag) };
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

const defaultMealSchedule = {
  breakfast: { label: "早餐", start: "07:00", end: "09:00" },
  lunch: { label: "午餐", start: "12:00", end: "13:00" },
  dinner: { label: "晚餐", start: "18:00", end: "20:00" },
  lateNight: { label: "宵夜", start: "21:30", end: "01:00" }
};

const dialoguePrompts = {
  mealType: "今天想吃哪一類？可以回飯類、麵食、輕食，或說都可以。",
  distance: "你希望店家離你多遠？附近 1 公里內、可到 2 公里，或距離不限？我也會先確認店家有營業。",
  hardConstraints: "我會先遵守你的過敏與忌口。還有其他一定要避開的食材嗎？",
  extraRestrictions: "可以告訴我過敏或不能吃的食材；這些會當成硬限制排除。",
  preferences: "口味上有特別想法嗎？可回清淡、熱食、濃郁、少糖，也可以說都可以。",
  budget: "今天預算大約多少？可輸入 100 到 300 元，或說沿用平常預算。",
  ready: "需求整理好了。要我依照這些條件開始推薦嗎？"
};

function createDialogueState(profile = {}) {
  const restrictions = [...(profile.allergies || []).map((item) => `${item}過敏`), ...(profile.avoid || []).map((item) => `不吃${item}`), ...(profile.noSpicy ? ["不吃辣"] : [])];
  const initialPrompt = `${dialoguePrompts.mealType}${restrictions.length ? `我也會記得你設定的${restrictions.join("、")}。` : ""}`;
  return { step: "mealType", profileContext: { allergies: [...(profile.allergies || [])], avoid: [...(profile.avoid || [])] }, slots: { mealType: null, maxDistanceKm: null, extraRestrictions: [], preferences: [], budget: null }, turns: [{ role: "assistant", text: initialPrompt }], offTopicCount: 0 };
}

function applyDialogueTurn(current = createDialogueState(), input = "") {
  const text = String(input).trim();
  if (/重來|重新開始|重新回答/.test(text)) return { state: createDialogueState(current?.profileContext), accepted: true, ready: false, reason: "restart" };
  const state = { ...current, slots: { ...current.slots, extraRestrictions: [...(current.slots?.extraRestrictions || [])], preferences: [...(current.slots?.preferences || [])] }, turns: [...(current.turns || [])] };
  if (!text) return { state, accepted: false, ready: state.step === "ready", reason: "empty" };
  state.turns.push({ role: "user", text });
  const lower = text.toLowerCase();
  const skip = /都可以|隨便|不限|跳過|沒有特別|沿用平常/.test(text);
  let accepted = false;
  if (state.step === "mealType") {
    const type = /不想|不要|不吃/.test(text) ? null : ["飯類", "麵食", "輕食"].find((item) => text.includes(item.replace("類", "")) || text.includes(item));
    if (type || skip) { state.slots.mealType = type || "不限"; state.step = "distance"; accepted = true; }
  } else if (state.step === "distance") {
    if (/附近|一公里|1公里|不要太遠/.test(text)) { state.slots.maxDistanceKm = 1; state.step = "hardConstraints"; accepted = true; }
    else if (/兩公里|二公里|2公里|可遠一點/.test(text)) { state.slots.maxDistanceKm = 2; state.step = "hardConstraints"; accepted = true; }
    else if (skip || /距離不限|都行/.test(text)) { state.slots.maxDistanceKm = null; state.step = "hardConstraints"; accepted = true; }
  } else if (state.step === "hardConstraints") {
    if (/補充|還有|新增/.test(text)) { state.step = "extraRestrictions"; accepted = true; }
    else if (/沒有|目前.*正確|都對|沒其他|不用/.test(text)) { state.step = "preferences"; accepted = true; }
    else {
      const restrictions = ["花生", "羊肉", "魚類", "乳製品", "芝麻", "大豆", "小麥", "辣", "香菜"].filter((item) => text.includes(item));
      if (restrictions.length && /過敏|不吃|不能吃|忌口|避開/.test(text)) { state.slots.extraRestrictions.push(...restrictions); state.step = "preferences"; accepted = true; }
    }
  } else if (state.step === "extraRestrictions") {
    const restrictions = ["花生", "羊肉", "魚類", "乳製品", "芝麻", "大豆", "小麥", "辣", "香菜"].filter((item) => text.includes(item));
    if (restrictions.length && /過敏|不吃|不能吃|忌口|避開/.test(text)) { state.slots.extraRestrictions.push(...restrictions); state.step = "preferences"; accepted = true; }
    else if (/沒有|完成|就這些|略過|不用/.test(text)) { state.step = "preferences"; accepted = true; }
  } else if (state.step === "preferences") {
    const matches = [["清淡", /清淡|清爽/], ["熱食", /熱食|熱的/], ["濃郁", /濃郁|重口味/], ["少糖", /少糖|不甜|低糖/], ["少油", /少油|清爽/]].filter(([, pattern]) => pattern.test(text)).map(([key]) => key);
    if (matches.length || skip) { state.slots.preferences = matches; state.step = "budget"; accepted = true; }
  } else if (state.step === "budget") {
    const amount = text.match(/\d{2,3}/)?.[0];
    if (amount && Number(amount) >= 100 && Number(amount) <= 300) { state.slots.budget = Number(amount); state.step = "ready"; accepted = true; }
    else if (skip) { state.slots.budget = null; state.step = "ready"; accepted = true; }
  } else if (state.step === "ready" && /推薦|開始|好|可以|是|幫我選|直接點|第一名/.test(text)) {
    accepted = true;
  }
  if (accepted) {
    state.offTopicCount = 0;
    state.turns.push({ role: "assistant", text: dialoguePrompts[state.step] || dialoguePrompts.ready });
  } else {
    state.offTopicCount = (state.offTopicCount || 0) + 1;
    const recovery = state.offTopicCount >= 2 ? "也可以點下方選項，或說「跳過」沿用平常設定。" : "";
    state.turns.push({ role: "assistant", text: `我先把今天找餐的需求完成。${dialoguePrompts[state.step] || dialoguePrompts.ready}${recovery}` });
  }
  state.turns = state.turns.slice(-20);
  return { state, accepted, ready: state.step === "ready", reason: accepted ? "accepted" : "off-topic" };
}

function resolveMealSchedule(profile = {}, options = {}) {
  if (profile.mealScheduleCustomized && profile.mealSchedule) return profile.mealSchedule;
  const schedule = structuredClone(defaultMealSchedule);
  const now = options.now instanceof Date ? options.now : new Date(options.now || Date.now());
  const dayType = options.dayType || (now.getDay() === 0 || now.getDay() === 6 ? "weekend" : "weekday");
  const todayKey = options.dateKey || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const cutoff = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  const recent = (profile.mealHistory || []).filter((item) => {
    if (!/^\d{2}:\d{2}$/.test(item.time || "")) return false;
    if (!item.createdAt) return true;
    const timestamp = new Date(item.createdAt).getTime();
    return Number.isFinite(timestamp) && timestamp >= cutoff && timestamp <= now.getTime();
  });
  const parseTime = (value) => { const [hours, mins] = value.split(":").map(Number); return hours * 60 + mins; };
  const formatTime = (value) => { const normalized = ((Math.round(value) % 1440) + 1440) % 1440; return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`; };
  const quantile = (values, p) => { const point = (values.length - 1) * p; const low = Math.floor(point); const high = Math.ceil(point); return values[low] + (values[high] - values[low]) * (point - low); };
  const mealOrder = Object.keys(defaultMealSchedule);
  const dayGroup = (item) => item.dayType || (item.createdAt ? ((new Date(item.createdAt).getDay() === 0 || new Date(item.createdAt).getDay() === 6) ? "weekend" : "weekday") : null);
  const byDate = new Map();
  for (const item of recent) {
    const dateKey = item.dayKey || item.createdAt?.slice(0, 10);
    if (!dateKey) continue;
    if (!byDate.has(dateKey)) byDate.set(dateKey, []);
    byDate.get(dateKey).push(item);
  }
  for (const key of mealOrder) {
    const defaultValue = schedule[key];
    const baseStart = parseTime(defaultValue.start);
    let baseEnd = parseTime(defaultValue.end);
    if (baseEnd <= baseStart) baseEnd += 1440;
    const anchor = (baseStart + baseEnd) / 2;
    const unwrap = (value) => { while (value - anchor > 720) value -= 1440; while (value - anchor < -720) value += 1440; return value; };
    const allMealRecords = recent.filter((item) => item.meal === key);
    const conditional = allMealRecords.filter((item) => dayGroup(item) === dayType);
    const selected = conditional;
    if (!selected.length) continue;
    const values = selected.map((item) => unwrap(parseTime(item.time))).sort((a, b) => a - b);
    const historicalMedian = quantile(values, 0.5);
    const todayRecords = recent.filter((item) => (item.dayKey || item.createdAt?.slice(0, 10)) === todayKey && mealOrder.indexOf(item.meal) < mealOrder.indexOf(key))
      .sort((a, b) => parseTime(a.time) - parseTime(b.time));
    const previousMeal = todayRecords.at(-1);
    let prediction = historicalMedian;
    let intervalMedian = null;
    if (previousMeal) {
      const intervals = [];
      for (const entries of byDate.values()) {
        const ordered = entries.filter((item) => dayGroup(item) === dayType).sort((a, b) => mealOrder.indexOf(a.meal) - mealOrder.indexOf(b.meal));
        for (let index = 1; index < ordered.length; index++) {
          const previous = ordered[index - 1]; const current = ordered[index];
          if (previous.meal !== previousMeal.meal || current.meal !== key) continue;
          let gap = parseTime(current.time) - parseTime(previous.time);
          if (gap <= 0) gap += 1440;
          if (gap >= 90 && gap <= 18 * 60) intervals.push(gap);
        }
      }
      if (intervals.length) {
        intervals.sort((a, b) => a - b);
        intervalMedian = quantile(intervals, 0.5);
        let intervalPrediction = parseTime(previousMeal.time) + intervalMedian;
        while (intervalPrediction - historicalMedian > 720) intervalPrediction -= 1440;
        while (intervalPrediction - historicalMedian < -720) intervalPrediction += 1440;
        prediction = historicalMedian * 0.4 + intervalPrediction * 0.6;
      }
    }
    const enoughForIqr = values.length >= 4;
    const shift = prediction - historicalMedian;
    const start = enoughForIqr ? quantile(values, 0.25) + shift : prediction - 30;
    const end = enoughForIqr ? quantile(values, 0.75) + shift : prediction + 30;
    schedule[key] = { ...defaultValue, start: formatTime(start), end: formatTime(end), prediction: formatTime(prediction), inferred: true, sampleCount: selected.length, dayType, intervalMedian, rangeMethod: enoughForIqr ? "iqr" : "warmup" };
  }
  return schedule;
}
return { rankDishes, applyFeedback, recordChoice, evaluateLocationReminder, resolveMealSchedule, defaultMealSchedule, createDialogueState, applyDialogueTurn };
});
