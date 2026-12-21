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
const simulatedOrderStates = Object.freeze(["已送出", "商家接單", "外送員取餐", "送達"]);
function authorizeMealAction(action, context = {}) {
  const permissions = context.permissions || {};
  if (action === "read-location" && permissions.location !== "granted") return { allowed: false, reason: "permission-required" };
  if (action === "read-calendar" && permissions.calendar !== "granted") return { allowed: false, reason: "permission-required" };
  if (action === "create-simulated-order") {
    if (!context.explicitSelection) return { allowed: false, reason: "user-selection-required" };
    if (!context.verifiedCandidate) return { allowed: false, reason: "candidate-not-verified" };
    return { allowed: true, reason: "simulated-order-allowed" };
  }
  if (action === "place-real-order") {
    if (!context.userConfirmed) return { allowed: false, reason: "confirmation-required" };
    if (!context.verifiedCandidate) return { allowed: false, reason: "candidate-not-verified" };
    return { allowed: true, reason: "confirmed-order-allowed" };
  }
  if (["read-menu", "recommend", "record-feedback", "resume-workflow", "read-location", "read-calendar"].includes(action)) return { allowed: true, reason: "allowed" };
  return { allowed: false, reason: "action-not-allowlisted" };
}
const toStringList = value => Array.isArray(value) ? value.map(item => String(item).trim()).filter(Boolean) : typeof value === "string" ? value.split(/[,，、]/).map(item => item.trim()).filter(Boolean) : [];
const hasListField = value => Array.isArray(value) || typeof value === "string";
const hasBooleanField = value => typeof value === "boolean" || value === "true" || value === "false";
const distanceInKm = (value, fallback = 3) => { const parsed = Number.parseFloat(value); return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback; };

function rankDishes(dishes, profile, options = {}) {
  profile ||= {};
  const candidates = (Array.isArray(dishes) ? dishes : []).filter(dish => dish && typeof dish === "object").map((dish, index) => ({
    ...dish,
    id: dish.id ?? `${dish.name || "餐點"}-${index}`,
    name: String(dish.name || "").trim(),
    price: dish.price == null ? Number.NaN : Number(dish.price),
    eta: dish.eta != null && Number.isFinite(Number(dish.eta)) && Number(dish.eta) >= 0 ? Number(dish.eta) : 60,
    distanceKm: distanceInKm(dish.distanceKm ?? dish.distance),
    allergens: toStringList(dish.allergens),
    ingredients: toStringList(dish.ingredients),
    tags: toStringList(dish.tags),
    spicy: dish.spicy === true || dish.spicy === "true",
    openNow: dish.openNow !== false && dish.openNow !== "false",
    safetyVerified: dish.safetyVerified !== false,
    reviewRating: dish.reviewRating != null && Number.isFinite(Number(dish.reviewRating)) && Number(dish.reviewRating) > 0 ? Math.min(5, Number(dish.reviewRating)) : 4
  })).filter(dish => dish.name && Number.isFinite(dish.price) && dish.price >= 0);
  const { selectedPreferences = [], rotation = 0 } = options;
  const excluded = [...(profile.allergies || []), ...(profile.avoid || [])];
  const preferences = { ...(profile.soft || {}) };
  selectedPreferences.forEach((key) => {
    preferences[key] = Math.max(preferences[key] || 0, 0.72);
  });
  const allowedTypes = mealTypeTerms[profile.mealType];
  const requiredTerms = options.requiredTerms || [];
  const weights = { taste: 0.4, price: 0.18, time: 0.14, distance: 0.18, review: 0.1, ...(profile.rankingWeights || {}) };
  for (const key of Object.keys(weights)) weights[key] = Number.isFinite(Number(weights[key])) && Number(weights[key]) > 0 ? Number(weights[key]) : 0;
  const budget = Number.isFinite(Number(profile.budget)) && Number(profile.budget) > 0 ? Number(profile.budget) : Number.POSITIVE_INFINITY;
  if ((preferences["快速送達"] || 0) > 0) { const extra = Math.min(0.1, preferences["快速送達"] * 0.1); weights.time += extra; weights.taste -= extra; }
  const weightTotal = Object.values(weights).reduce((sum, value) => sum + Math.max(0, value), 0) || 1;
  const ranked = candidates
    .filter((dish) => dish.price <= budget)
    .filter((dish) => !excluded.length || dish.safetyVerified)
    .filter((dish) => !dish.allergens.some((allergen) => excluded.includes(allergen)))
    .filter((dish) => ![...(profile.avoid || []), ...(profile.allergies || [])].some((term) => [dish.name, ...(dish.ingredients || []), ...(dish.tags || [])].some(value => String(value).includes(term))))
    .filter((dish) => !(profile.noSpicy && dish.spicy))
    .filter((dish) => !options.requireSpicy || dish.spicy === true)
    .filter((dish) => dish.openNow !== false)
    .filter((dish) => profile.maxDistanceKm == null || Number.parseFloat(dish.distanceKm ?? dish.distance) <= profile.maxDistanceKm)
    .filter((dish) => !allowedTypes || allowedTypes.some((term) => dish.name.includes(term)))
    .filter((dish) => requiredTerms.every((term) => [dish.name, ...(dish.ingredients || []), ...(dish.tags || [])].some(value => String(value).includes(term))))
    .map((dish) => {
      const hits = dish.tags.map(tag => ({ tag, weight: Number(preferences[tag] || 0) }))
        .filter(item => Number.isFinite(item.weight) && item.weight >= 0.35);
      const clamp = value => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
      const taste = clamp(hits.reduce((sum, item) => sum + item.weight, 0) / Math.max(1, hits.length));
      const sensitivity = Number.isFinite(Number(profile.priceSensitivity)) ? Number(profile.priceSensitivity) : 0;
      const price = clamp(1 - (dish.price / budget) * (0.5 + sensitivity * 0.35));
      const time = clamp(1 - dish.eta / 60);
      const distanceKm = Number.parseFloat(dish.distanceKm ?? dish.distance) || 0;
      const distance = clamp(1 - distanceKm / 3);
      const review = clamp(Number(dish.reviewRating ?? 4) / 5);
      const dishSignals = (profile.dishFeedback || []).filter((item) => item.dishId === dish.id);
      const penalty = dishSignals.reduce((sum, item) => sum + (item.reason === "不喜歡口感" || item.reason === "整體不合口味" ? 0.12 : item.reason === "份量不合" ? 0.08 : 0), 0);
      const weightedScore = (taste * weights.taste + price * weights.price + time * weights.time + distance * weights.distance + review * weights.review) / weightTotal;
      return { ...dish, distanceKm, score: Math.round(clamp(weightedScore - penalty) * 100), hits: hits.sort((a, b) => b.weight - a.weight).map((item) => item.tag) };
    })
    .sort((a, b) => {
      const scoreOrder = b.score - a.score || b.reviewRating - a.reviewRating || a.distanceKm - b.distanceKm || a.price - b.price;
      if (scoreOrder) return scoreOrder;
      const aId = String(a.id); const bId = String(b.id);
      return aId < bId ? -1 : aId > bId ? 1 : 0;
    });
  if (!ranked.length) return [];
  const start = rotation % ranked.length;
  return [...ranked.slice(start), ...ranked.slice(0, start)].slice(0, 3);
}

function rankDishesForRequest(dishes, profile, options = {}) {
  const requestProfile = options.requireSpicy ? { ...profile, noSpicy: false } : profile;
  const strict = rankDishes(dishes, requestProfile, options);
  if (strict.length >= 3) return { dishes: strict, broadened: false, broadenedLevel: null };
  let combined = [...strict];
  let broadenedLevel = null;
  const addCandidates = (candidates, level) => {
    const seen = new Set(combined.map(dish => dish.id));
    const additions = candidates.filter(dish => !seen.has(dish.id)).slice(0, 3 - combined.length);
    if (additions.length) { combined.push(...additions); broadenedLevel = level; }
  };
  if ((options.requiredTerms || []).length) {
    addCandidates(rankDishes(dishes, requestProfile, { ...options, requiredTerms: [] }), "similar-item");
  }
  if (combined.length < 3 && profile.mealType && profile.mealType !== "不限") {
    addCandidates(rankDishes(dishes, { ...requestProfile, mealType: "不限" }, { ...options, requiredTerms: [] }), "similar-category");
  }
  return { dishes: combined, broadened: combined.length > strict.length, broadenedLevel };
}

function diagnoseEmptyRecommendations(dishes, profile = {}, options = {}) {
  const candidates = normalizeDishCatalog(dishes);
  if (!candidates.length) return { reason: "no-data", count: 0 };
  let remaining = candidates;
  const stage = (next, reason) => {
    if (remaining.length && !next.length) return reason;
    remaining = next;
    return null;
  };
  const budget = Number.isFinite(Number(profile.budget)) && Number(profile.budget) > 0 ? Number(profile.budget) : Number.POSITIVE_INFINITY;
  let reason = stage(remaining.filter(dish => dish.price <= budget), "budget");
  if (reason) return { reason, count: 0 };
  const excluded = [...(profile.allergies || []), ...(profile.avoid || [])];
  reason = stage(remaining.filter(dish => !excluded.length || dish.safetyVerified), "dietary-data");
  if (reason) return { reason, count: 0 };
  reason = stage(remaining.filter(dish => !dish.allergens.some(item => excluded.includes(item)) && !excluded.some(term => [dish.name, ...dish.ingredients, ...dish.tags].some(value => String(value).includes(term)))), "dietary");
  if (reason) return { reason, count: 0 };
  reason = stage(remaining.filter(dish => options.requireSpicy ? dish.spicy : !(profile.noSpicy && dish.spicy)), "spice");
  if (reason) return { reason, count: 0 };
  reason = stage(remaining.filter(dish => dish.openNow), "closed");
  if (reason) return { reason, count: 0 };
  reason = stage(remaining.filter(dish => profile.maxDistanceKm == null || dish.distanceKm <= Number(profile.maxDistanceKm)), "distance");
  if (reason) return { reason, count: 0 };
  const allowedTypes = mealTypeTerms[profile.mealType];
  reason = stage(remaining.filter(dish => !allowedTypes || allowedTypes.some(term => dish.name.includes(term))), "meal-type");
  if (reason) return { reason, count: 0 };
  const terms = options.requiredTerms || [];
  reason = stage(remaining.filter(dish => terms.every(term => [dish.name, ...dish.ingredients, ...dish.tags].some(value => String(value).includes(term)))), "request");
  return reason ? { reason, count: 0 } : { reason: "no-match", count: remaining.length };
}

function normalizeDishCatalog(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.filter(row => row && typeof row === "object" && row.name && row.price != null && Number.isFinite(Number(row.price)) && hasListField(row.allergens) && hasListField(row.ingredients) && hasBooleanField(row.openNow)).map((row, index) => ({
    ...row,
    id: row.id ?? `${String(row.name || "餐點").trim()}-${index}`,
    name: String(row.name || "").trim(),
    shop: String(row.shop || "附近店家"),
    price: row.price == null ? Number.NaN : Number(row.price),
    eta: Number.isFinite(Number(row.eta)) && Number(row.eta) >= 0 ? Number(row.eta) : 30,
    distance: row.distance ?? (Number.isFinite(Number(row.distanceKm)) ? `${Number(row.distanceKm)} km` : "距離未知"),
    distanceKm: distanceInKm(row.distanceKm ?? row.distance),
    allergens: toStringList(row.allergens),
    ingredients: toStringList(row.ingredients),
    tags: toStringList(row.tags),
    spicy: row.spicy === true || row.spicy === "true",
    openNow: row.openNow !== false && row.openNow !== "false",
    safetyVerified: row.safetyVerified !== false,
    reviewRating: row.reviewRating != null && Number.isFinite(Number(row.reviewRating)) && Number(row.reviewRating) > 0 ? Math.min(5, Number(row.reviewRating)) : 4,
    reviewCount: Number.isFinite(Number(row.reviewCount)) ? Math.max(0, Number(row.reviewCount)) : 0,
    reviewSummary: String(row.reviewSummary || "目前沒有評論摘要。")
  })).filter(row => row.name && Number.isFinite(row.price) && row.price >= 0);
}

async function resolveDishCatalog(provider, mockDishes) {
  let reason = provider ? "api-unavailable" : "no-api";
  if (provider && typeof provider.getDishes === "function") {
    let timeout;
    try {
      const data = await Promise.race([
        provider.getDishes(),
        new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error("catalog-timeout")), 4000); })
      ]);
      const liveDishes = normalizeDishCatalog(data);
      if (liveDishes.length) return { dishes: liveDishes, source: "api", reason: null };
      reason = "empty-or-invalid-api-data";
    } catch {
      reason = "api-error";
    } finally {
      clearTimeout(timeout);
    }
  }
  return { dishes: normalizeDishCatalog(mockDishes), source: "demo", reason };
}

function applyFeedback(profile, reason, dishId = null, rating = 0, note = "", dishTags = []) {
  const next = { ...profile, soft: { ...(profile.soft || {}) }, dishFeedback: [...(profile.dishFeedback || [])] };
  const normalizedTags = [...new Set((Array.isArray(dishTags) ? dishTags : []).map(tag => String(tag).trim()).filter(Boolean))];
  const messages = {
    太甜: "甜度偏好已降低，會少推薦偏甜的餐點。",
    太油: "記下你上一餐覺得太油，這次會優先推薦清淡少油的選項。",
    太貴: "價格敏感度已提高，會優先推薦更符合預算的選項。",
    太慢: "等待時間偏好已調低，會優先推薦較快送達的餐點。",
    不夠清淡: "清淡偏好已提高，會更優先推薦清爽餐點。",
    不喜歡口感: "已記下這次的口感回饋，相關品項會降低排序。",
    份量不合: "已記下你對份量的回饋，之後會優先找更合適的餐點。"
  };
  if (reason === "太甜") next.soft["微甜"] = Math.max(0, (next.soft["微甜"] ?? 0.1) - 0.2);
  if (reason === "太油") { next.soft["少油"] = Math.min(1, (next.soft["少油"] ?? 0.5) + 0.25); next.soft["清淡"] = Math.min(1, (next.soft["清淡"] ?? 0.5) + 0.15); }
  if (reason === "不夠清淡") next.soft["清淡"] = Math.min(1, (next.soft["清淡"] ?? 0.5) + 0.2);
  if (reason === "太貴") next.priceSensitivity = Math.min(1, (next.priceSensitivity || 0) + 0.25);
  if (reason === "太慢") next.soft["快速送達"] = Math.min(1, (next.soft["快速送達"] || 0) + 0.25);
  if (rating >= 4) for (const tag of normalizedTags) next.soft[tag] = Math.min(1, (next.soft[tag] ?? 0.5) + 0.25);
  if (rating > 0 && rating <= 2) for (const tag of normalizedTags) next.soft[tag] = Math.max(0, (next.soft[tag] ?? 0.5) - 0.25);
  if (["不喜歡口感", "份量不合"].includes(reason) && dishId !== null) next.dishFeedback.push({ dishId, reason });
  if (rating > 0 && rating <= 2 && dishId !== null) next.dishFeedback.push({ dishId, reason: "整體不合口味" });
  next.feedbackHistory = [...(next.feedbackHistory || []), { reason, dishId, rating, note, updatedTags: normalizedTags, createdAt: new Date().toISOString() }];
  const ratingMessage = rating >= 4 && normalizedTags.length ? `記下你喜歡這份餐的${normalizedTags.join("、")}，下一輪會提高相似餐點的排序。` : rating > 0 && rating <= 2 && normalizedTags.length ? `記下你不喜歡這份餐的${normalizedTags.join("、")}，下一輪會降低相似餐點的排序。` : rating >= 4 ? "記下了，之後會多留意這道餐點的風味特徵。" : rating > 0 ? "記下了這次的感受，下次推薦會再調整。" : "已記下這次回饋，之後會參考你的評價調整推薦。";
  return { profile: next, message: messages[reason] || ratingMessage };
}

function createSimulatedOrder(dishId) {
  const first = simulatedOrderStates[0];
  return { id: `demo-${dishId ?? "meal"}`, dishId: dishId ?? null, status: first, history: [first] };
}

function transitionSimulatedOrder(order) {
  if (!order || !simulatedOrderStates.includes(order.status)) return { accepted: false, reason: "invalid-order", order: order ?? null };
  const index = simulatedOrderStates.indexOf(order.status);
  if (index === simulatedOrderStates.length - 1) return { accepted: false, reason: "already-delivered", order };
  const status = simulatedOrderStates[index + 1];
  return { accepted: true, reason: "advanced", order: { ...order, status, history: [...(Array.isArray(order.history) ? order.history : [order.status]), status] } };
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

function parseRejectedPreferences(input, dishes = []) {
  const text = String(input || "").trim();
  const mealType = /麵/.test(text) ? "麵食" : /飯|便當|丼/.test(text) ? "飯類" : /沙拉|三明治|輕食/.test(text) ? "輕食" : null;
  const preferences = [...new Set(["清淡", "少油", "熱食", "日式", "濃郁", "快速送達", "微甜", "湯品", "超值"].filter(tag => text.includes(tag)))];
  if (/太油|油膩|清爽/.test(text)) preferences.push("清淡", "少油");
  const requireSpicy = /辣/.test(text) && !/(不吃辣|不想吃辣|不要吃辣|不要辣|不能吃辣)/.test(text);
  if (requireSpicy) preferences.push("辣味");
  const preferenceSet = new Set(preferences);
  const categoryWords = ["麵食", "飯類", "輕食", "便當", "丼", "沙拉", "三明治", "牛肉", "雞肉", "羊肉", "鮭魚", "魚類", "雞胸", "湯", "咖哩"];
  const terms = [...new Set(dishes.flatMap(dish => [dish.name, ...(dish.ingredients || []), ...(dish.tags || [])]))]
    .filter(term => term.length >= 2 && text.includes(term) && !preferenceSet.has(term) && !["清淡", "少油", "熱食", "日式", "濃郁", "快速送達", "微甜", "湯品", "超值"].includes(term));
  for (const word of categoryWords) if (text.includes(word) && !terms.includes(word)) terms.push(word);
  return { mealType, preferences: [...new Set(preferences)], requiredTerms: terms, requireSpicy };
}

function buildRecommendationExplanation(profile = {}, options = {}) {
  if (options.userRequest) return `你剛剛提到「${options.userRequest}」，我依這個新想法重新篩選，同時保留你的過敏、忌口和預算限制。`;
  const lastFeedback = [...(profile.feedbackHistory || [])].reverse().find(item => item.reason);
  if (lastFeedback?.reason === "太油") return "你上一餐回饋覺得太油，所以這餐我把清淡、少油的選項排前面；過敏和忌口也會繼續替你守住。";
  if (lastFeedback?.reason === "不夠清淡") return "你上次希望吃得清淡一點，這餐我先把清爽少油的選項排前面。";
  const preferred = Object.entries(profile.soft || {}).filter(([, weight]) => weight >= 0.6).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([tag]) => tag);
  return preferred.length ? `我沿用你平常喜歡的${preferred.join("、")}，先確認店家有營業，再按距離、價格和送達時間替你排前三名。` : "我先遵守你設定的飲食限制，確認店家有營業，再替你排出前三名。";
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
return { rankDishes, rankDishesForRequest, diagnoseEmptyRecommendations, normalizeDishCatalog, resolveDishCatalog, applyFeedback, recordChoice, createSimulatedOrder, transitionSimulatedOrder, simulatedOrderStates, evaluateLocationReminder, resolveMealSchedule, defaultMealSchedule, parseRejectedPreferences, buildRecommendationExplanation, authorizeMealAction };
});
