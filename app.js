const { rankDishesForRequest, diagnoseEmptyRecommendations, resolveDishCatalog, applyFeedback, recordChoice, createSimulatedOrder, transitionSimulatedOrder, simulatedOrderStates, resolveMealSchedule, parseRejectedPreferences, buildRecommendationExplanation } = window.MealLogic;

const dishes = [
  { id: 1, name: "舒肥雞胸溫沙拉", shop: "日常食光・健康餐盒", price: 175, eta: 22, distance: "0.8 km", openNow: true, emoji: "🥗", art: "sage", tags: ["清淡", "少油", "高蛋白", "熱食"], ingredients: ["雞肉", "生菜", "香菜"], allergens: [], spicy: false, sweetness: 0 },
  { id: 2, name: "炙燒鮭魚野菜飯", shop: "小日和食堂", price: 195, eta: 28, distance: "1.2 km", openNow: true, emoji: "🍱", art: "rose", tags: ["清淡", "日式", "熱食"], ingredients: ["鮭魚", "蔬菜", "米飯"], allergens: ["魚類"], spicy: false, sweetness: 0 },
  { id: 3, name: "番茄牛肉燉飯", shop: "暖暖廚房", price: 185, eta: 25, distance: "0.9 km", openNow: true, emoji: "🍛", art: "yellow", tags: ["熱食", "番茄", "家常"], ingredients: ["牛肉", "番茄", "乳製品", "米飯"], allergens: ["乳製品"], spicy: false, sweetness: 0 },
  { id: 4, name: "香煎雞腿便當", shop: "禾日餐盒", price: 145, eta: 19, distance: "0.5 km", openNow: true, emoji: "🍗", art: "", tags: ["熱食", "家常", "超值"], ingredients: ["雞肉", "米飯", "蔬菜"], allergens: [], spicy: false, sweetness: 0 },
  { id: 5, name: "胡麻豆腐蕎麥麵", shop: "青禾小館", price: 160, eta: 24, distance: "1.1 km", openNow: true, emoji: "🍜", art: "blue", tags: ["清淡", "日式", "少油"], ingredients: ["芝麻", "大豆", "蕎麥"], allergens: ["芝麻", "大豆"], spicy: false, sweetness: 0 },
  { id: 6, name: "香辣牛肉拌麵", shop: "巷口麵屋", price: 150, eta: 18, distance: "0.4 km", openNow: false, emoji: "🍜", art: "yellow", tags: ["濃郁", "麵食", "熱食"], ingredients: ["牛肉", "小麥", "辣椒"], allergens: ["小麥"], spicy: true, sweetness: 0 },
  { id: 7, name: "蜜汁照燒雞丼", shop: "小日和食堂", price: 165, eta: 23, distance: "1.2 km", openNow: true, emoji: "🍚", art: "rose", tags: ["日式", "熱食", "微甜"], ingredients: ["雞肉", "大豆", "小麥", "米飯"], allergens: ["大豆", "小麥"], spicy: false, sweetness: 0.8 },
  { id: 8, name: "香菇雞湯麵線", shop: "暖暖廚房", price: 135, eta: 21, distance: "0.9 km", openNow: true, emoji: "🍲", art: "sage", tags: ["清淡", "熱食", "湯品"], ingredients: ["雞肉", "香菇", "小麥"], allergens: [], spicy: false, sweetness: 0 },
  { id: 9, name: "花生醬雞肉三明治", shop: "早安慢慢", price: 120, eta: 16, distance: "0.6 km", openNow: false, emoji: "🥪", art: "yellow", tags: ["輕食", "微甜"], ingredients: ["花生", "雞肉", "小麥"], allergens: ["花生", "小麥"], spicy: false, sweetness: 0.5 },
  { id: 10, name: "麻辣羊肉鍋", shop: "川味食堂", price: 220, eta: 35, distance: "1.8 km", openNow: true, emoji: "🍲", art: "rose", tags: ["濃郁", "熱食", "辣味"], ingredients: ["羊肉", "辣椒"], allergens: [], spicy: true, sweetness: 0 },
  { id: 11, name: "香辣雞絲湯麵", shop: "巷口麵屋", price: 165, eta: 22, distance: "0.7 km", openNow: true, emoji: "🍜", art: "yellow", tags: ["辣味", "熱食", "湯品"], ingredients: ["雞肉", "小麥", "辣椒"], allergens: ["小麥"], spicy: true, sweetness: 0 },
  { id: 12, name: "韓式辣豆腐拌飯", shop: "小日和食堂", price: 180, eta: 26, distance: "1.0 km", openNow: true, emoji: "🍚", art: "rose", tags: ["辣味", "熱食", "韓式"], ingredients: ["豆腐", "大豆", "米飯", "辣椒"], allergens: ["大豆"], spicy: true, sweetness: 0 },
  { id: 13, name: "椒麻雞腿便當", shop: "禾日餐盒", price: 175, eta: 20, distance: "0.6 km", openNow: true, emoji: "🍱", art: "sage", tags: ["辣味", "熱食", "家常"], ingredients: ["雞肉", "米飯", "蔬菜", "辣椒"], allergens: [], spicy: true, sweetness: 0 }
];

const shopReviews = {
  "日常食光・健康餐盒": { reviewRating: 4.8, reviewCount: 186, reviewSummary: "評論常提到雞胸嫩、醬料清爽。" },
  "小日和食堂": { reviewRating: 4.6, reviewCount: 243, reviewSummary: "食材新鮮、調味平衡是常見好評。" },
  "暖暖廚房": { reviewRating: 4.5, reviewCount: 201, reviewSummary: "家常口味和足量份量受到肯定。" },
  "禾日餐盒": { reviewRating: 4.6, reviewCount: 319, reviewSummary: "配菜豐富、出餐穩定是常見好評。" },
  "青禾小館": { reviewRating: 4.4, reviewCount: 157, reviewSummary: "蕎麥麵口感與胡麻醬常獲推薦。" },
  "巷口麵屋": { reviewRating: 4.5, reviewCount: 282, reviewSummary: "評論常提麵條Q彈，辣味餐點辣感明顯。" },
  "早安慢慢": { reviewRating: 4.3, reviewCount: 98, reviewSummary: "方便外帶、準備快速是常見好評。" },
  "川味食堂": { reviewRating: 4.4, reviewCount: 211, reviewSummary: "香麻夠味；評論也提醒部分餐點辣度較高。" }
};

const defaultProfile = { budget: 200, allergies: ["花生"], avoid: ["羊肉"], mealHistory: [], mealScheduleCustomized: false, soft: { "清淡": 0.86, "少油": 0.62, "熱食": 0.72, "日式": 0.5, "微甜": 0.08, "濃郁": 0.18 }, noSpicy: false, mealType: "不限" };
const saved = JSON.parse(localStorage.getItem("shike-demo-profile") || "null");
const mockDishData = dishes.map(dish=>({...shopReviews[dish.shop],...dish}));
const state = { view: "home", profile: saved || structuredClone(defaultProfile), dishes: mockDishData, catalogSource: "demo", catalogReason: "no-api", emptyReason: null, sessionBudget: (saved || defaultProfile).budget, sessionPreferences: [], sessionMealType: null, sessionDistance: null, sessionHardRestrictions: [], sessionRequiredTerms: [], sessionRequireSpicy: false, recommendationBroadened: false, rejectionMode: false, userRequest: "", dish: null, simulatedOrder: null, orderIndex: 0, delay: false, rating: 0, updatedPreference: "", rotation: 0 };
const dialogueKey = "shike-demo-active-dialogue";
localStorage.removeItem(dialogueKey);
state.profile.locationReminder ||= { enabled: false, permission: "not-requested", event: "arrive-work", lastTriggeredAt: 0 };
state.profile.calendarConnection ||= { connected: false, permission: "not-requested" };
const alarmKey = `shike-demo-alarm-${new Date().toISOString().slice(0,10)}-${getActiveMeal().key}`;
const promptShownKey = `${alarmKey}-prompt-shown`;
state.alarmStatus = localStorage.getItem(alarmKey) || "pending";
const orderStages = simulatedOrderStates;
const root = document.querySelector("#view-root");
const modalRoot = document.querySelector("#modal-root");
let toastTimer;

function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]); }
function persist() { localStorage.setItem("shike-demo-profile", JSON.stringify(state.profile)); }
function setAlarmStatus(status) { state.alarmStatus = status; localStorage.setItem(alarmKey, status); }
function showToast(message) { const toast = document.querySelector("#toast"); toast.textContent = message; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2600); }
function setHeader(title, subtitle, crumb = "今日用餐") { document.querySelector("#page-title").textContent = title; document.querySelector("#page-subtitle").textContent = subtitle; document.querySelector("#crumb-current").textContent = crumb; }
function updateProgress(step) { document.querySelectorAll(".progress-step").forEach((item) => { const n = Number(item.dataset.step); item.classList.toggle("current", n === step); item.classList.toggle("done", n < step); }); }
function renderAgentTrace(activeStep) {
  const executionDetail = state.updatedPreference ? "已完成模擬配送；回饋已記錄且偏好更新可追溯。" : activeStep >= 3 ? "使用者已選餐；訂單只由模擬狀態機推進。" : "等待使用者選餐；目前只建立模擬訂單。";
  const stages = [
    ["智慧鬧鐘", "提醒已回應，餐時狀態已記錄。"],
    ["需求對話", "沿用已保存偏好；有新想法時才解析。"],
    ["智慧決策", "硬限制先過濾，再排序並解釋前三名。"],
    ["代理執行", executionDetail],
    ["智慧學習", state.updatedPreference ? "餐後評價已記錄，軟偏好更新完成。" : "用餐後記錄評價，更新下一輪偏好。"]
  ];
  return `<section class="panel agent-trace"><div class="agent-trace-heading"><strong>代理執行紀錄</strong><span>流程可追蹤</span></div><div class="agent-trace-steps">${stages.map(([name, detail], index) => `<div class="agent-trace-step ${index < activeStep ? "complete" : index === activeStep ? "active" : "waiting"}"><i>${index < activeStep ? "✓" : String(index + 1).padStart(2, "0")}</i><span><b>${name}</b><small>${detail}</small></span></div>`).join("")}</div><p class="agent-guard"><b>安全哨兵</b>　過敏、忌口與預算由規則鎖定；真實下單需本人再次確認。</p></section>`;
}
function getActiveMeal(now = new Date()) {
  const minute = now.getHours() * 60 + now.getMinutes();
  const schedule = resolveMealSchedule(state.profile);
  const meals = Object.entries(schedule).map(([key, meal]) => ({ key, ...meal, startMinute: Number(meal.start.slice(0,2))*60+Number(meal.start.slice(3)), endMinute: Number(meal.end.slice(0,2))*60+Number(meal.end.slice(3)) }));
  const current = meals.find(meal => meal.endMinute > meal.startMinute ? minute >= meal.startMinute && minute < meal.endMinute : minute >= meal.startMinute || minute < meal.endMinute);
  if (current) return current;
  return meals.filter(meal=>meal.startMinute>minute).sort((a,b)=>a.startMinute-b.startMinute)[0] || meals[0];
}
function openMealPrompt() {
  modalRoot.hidden=false;
  const meal=getActiveMeal();
  modalRoot.innerHTML=`<div class="modal meal-prompt" role="dialog" aria-modal="true" aria-labelledby="meal-prompt-title"><div class="meal-prompt-mark">☀</div><p class="meal-prompt-kicker">${meal.label}時間到了</p><h2 id="meal-prompt-title">現在要不要吃飯？</h2><p class="meal-prompt-copy">想吃的話，我會照你平常的喜好和飲食限制，先幫你挑好。</p><div class="meal-prompt-actions"><button class="primary-btn" data-action="meal-prompt-start">好，幫我找一份</button><button class="outline-btn" data-action="meal-prompt-ate">這餐吃過了</button><button class="back-button" data-action="meal-prompt-later">稍後提醒我</button></div><small>提醒僅為此 Demo 的模擬，不會在背景推播。</small></div>`;
}
function renderHome() {
  const activeMeal=getActiveMeal();
  setHeader(`${activeMeal.label}時間，交給我吧。`, "少問一點，多懂你一點。今天想吃什麼，我先幫你挑。"); updateProgress(0);
  const mealSchedule = resolveMealSchedule(state.profile);
  const localNow = new Date();
  const currentTime = `${String(localNow.getHours()).padStart(2,"0")}:${String(localNow.getMinutes()).padStart(2,"0")}`;
  const activeOrder = state.dish && state.orderIndex < orderStages.length - 1;
  const alarmMessage = { pending: `${activeMeal.label}時段提醒（模擬）`, snoozed: "已延後 15 分鐘（模擬）", ate: `已記錄：${activeMeal.label}吃過了`, skipped: "這個時段今天不再提醒" }[state.alarmStatus];
  root.innerHTML = `<div class="home-grid"><section class="hero-card"><span class="hero-kicker"><i></i> 智慧鬧鐘・${activeMeal.label}時段</span><h2>${state.alarmStatus === "ate" ? `已經吃過${activeMeal.label}了。` : state.alarmStatus === "skipped" ? "今天先不提醒你。" : "差不多該吃飯了，<br>要幫你找點好吃的嗎？"}</h2><p>${activeOrder ? "你有一筆尚未完成的模擬用餐流程，請先回到訂單追蹤。" : "我會記得你的飲食限制，直接整理幾個合適選擇。"}</p><div class="hero-actions">${activeOrder ? `<button class="primary-btn" data-action="orders">繼續訂單追蹤 →</button>` : `<button class="primary-btn" data-action="start">開始找餐 <span>→</span></button><button class="secondary-btn" data-action="snooze">延後 15 分鐘</button><button class="secondary-btn" data-action="ate">已經吃過</button><button class="secondary-btn" data-action="skip">今天略過</button>`}</div><div class="hero-art" aria-hidden="true">🍜</div><div class="alarm-meta">${alarmMessage}・非系統通知</div></section>
  <section class="panel side-card"><div class="card-title-row"><span class="card-title">我的用餐時段</span><button class="tiny-link" data-action="settings">調整</button></div><div class="meal-window">${state.profile.mealScheduleCustomized?"依照你設定的時段提醒":state.profile.mealHistory?.length?"依照近期用餐紀錄調整": "尚無設定或紀錄，先採用建議時段"}</div><div class="meal-schedule-list">${Object.values(mealSchedule).map(meal=>`<div class="meal-schedule-item"><span>${meal.label}</span><strong>${meal.start}–${meal.end}${meal.prediction?`<small>建議 ${meal.prediction}</small>`:""}</strong></div>`).join("")}</div><div class="meal-history-form"><select id="meal-log-type" aria-label="用餐類別"><option value="breakfast">記錄早餐</option><option value="lunch" selected>記錄午餐</option><option value="dinner">記錄晚餐</option><option value="lateNight">記錄宵夜</option></select><input id="meal-log-time" type="time" value="${currentTime}" aria-label="用餐時間"><button class="tiny-link" data-action="record-meal">記錄時間</button></div><div class="preference-row">${state.profile.allergies.map(x=>`<span class="chip green">🔒 ${escapeHtml(x)}過敏</span>`).join("")}${state.profile.avoid.map(x=>`<span class="chip">不吃${escapeHtml(x)}</span>`).join("")}<span class="chip orange">預算 $${state.profile.budget} 內</span></div></section></div>
  <div class="section-heading"><div><h3>我記得你的喜好</h3><p>從你設定與過往選擇整理而來，可隨時調整</p></div><button data-action="settings">管理偏好 →</button></div>
  <div class="insight-row"><div class="panel insight-card"><span class="insight-icon">☘</span><span><strong>偏好清淡少油</strong><small>近期選擇 4 次</small></span></div><div class="panel insight-card"><span class="insight-icon peach">◉</span><span><strong>通常選熱食</strong><small>已套用在今天推薦</small></span></div><div class="panel insight-card"><span class="insight-icon yellow">↗</span><span><strong>平均等候 25 分鐘</strong><small>不會推薦太遠的餐點</small></span></div></div>
  <section class="panel location-card"><div><strong>依地點提醒</strong><p>${state.profile.locationReminder.enabled ? "功能已開啟（互動原型）" : "目前關閉；不會使用定位"}</p><small>Demo 不讀取真實位置、不在背景追蹤。正式功能僅在鬧鐘啟用時接收地理圍欄事件。</small></div><button class="outline-btn" data-action="simulate-location">模擬一次地點事件</button></section>`;
}
function getRecommendations() {
  const extra = state.sessionHardRestrictions || [];
  const profile={ ...state.profile, allergies: [...new Set([...state.profile.allergies, ...extra.filter(item=>["花生","魚類","乳製品","芝麻","大豆","小麥"].includes(item))])], avoid: [...new Set([...state.profile.avoid, ...extra])], noSpicy: state.profile.noSpicy || extra.includes("辣"), budget: state.sessionBudget, mealType: state.sessionMealType || state.profile.mealType, maxDistanceKm: state.sessionDistance ?? state.profile.maxDistanceKm };
  const options={ selectedPreferences: state.sessionPreferences, requiredTerms: state.sessionRequiredTerms || [], requireSpicy: state.sessionRequireSpicy, rotation: state.rotation };
  const result=rankDishesForRequest(state.dishes, profile, options);
  state.recommendationBroadened=result.broadened;
  state.emptyReason=result.dishes.length?null:diagnoseEmptyRecommendations(state.dishes, state.sessionRequireSpicy?{...profile,noSpicy:false}:profile, options).reason;
  return result.dishes;
}
function catalogSourceLabel() {
  if(state.catalogSource==="api") return "店家資料：已連接資料來源";
  if(state.catalogReason==="api-error") return "店家資料：API 連線失敗或逾時，已改用 Demo 模擬";
  if(state.catalogReason==="empty-or-invalid-api-data") return "店家資料：API 未提供有效餐點，已改用 Demo 模擬";
  if(state.catalogReason==="api-unavailable") return "店家資料：API 介面無效，已改用 Demo 模擬";
  return "店家資料：Demo 模擬（未提供 API）";
}
function dishRecommendationReason(dish) {
  const reasons=[];
  if(state.userRequest&&/辣|麻辣|香辣|椒麻/.test(state.userRequest)&&dish.spicy) reasons.push("你說想吃辣，我特別挑了有辣味的餐點");
  if(dish.hits.length) reasons.push(`符合你偏好的${dish.hits.slice(0,2).join("、")}`);
  const lastFeedback=[...(state.profile.feedbackHistory||[])].reverse().find(item=>item.reason);
  if(lastFeedback?.reason==="太油"&&dish.tags.some(tag=>["清淡","少油"].includes(tag))) reasons.push("你上次覺得太油，這次先挑清淡少油的選項");
  if(state.recommendationBroadened&&!(state.sessionRequiredTerms||[]).every(term=>[dish.name,...(dish.ingredients||[]),...(dish.tags||[])].some(value=>String(value).includes(term)))) reasons.push("完全符合的新選項不足三個，這份依相近口味補上，安全限制不變");
  if(!reasons.length) reasons.push(`價格 $${dish.price} 在預算內，約 ${dish.eta} 分鐘可送達`);
  return reasons.slice(0,2).join("；");
}
function renderRecommendations() {
  setHeader("我替你挑好了。", "先確認不踩飲食限制，再依你喜歡的清淡熱食排序。", "挑選餐點"); updateProgress(2);
  const recs=getRecommendations();
  const explanation=buildRecommendationExplanation(state.profile,{userRequest:state.userRequest})+(state.recommendationBroadened?" 完全符合新想法的項目不足三個，我保留最接近的結果並以相近選項補足；過敏、忌口、營業狀態及預算限制不變。":"");
  const emptyMessages={"no-data":"目前沒有可用的餐點資料。","budget":"目前候選餐點都超出你的預算。","dietary-data":"餐點缺少過敏原或食材資料，為了安全我先不推薦。","dietary":"符合其他條件的餐點都碰到你設定的過敏或忌口。","spice":"目前沒有同時符合辣度設定的餐點。","closed":"符合條件的店家目前都沒有營業。","distance":"符合條件的餐點都超出已設定的距離。","meal-type":"目前沒有符合所選餐別的餐點。","request":"目前沒有餐點符合你剛剛提出的條件。","no-match":"目前沒有同時符合所有條件的餐點。"};
  if(!recs.length){root.innerHTML=`${renderAgentTrace(2)}<section class="panel empty-state"><div class="empty-icon">🍽️</div><h3>目前沒有符合條件又營業中的餐點</h3><p>${emptyMessages[state.emptyReason]||emptyMessages["no-match"]}我沒有放寬你的過敏、忌口、營業狀態或預算限制。你可以換個想法再找，或到偏好設定調整。</p><p class="catalog-note">${catalogSourceLabel()}</p><div class="empty-actions"><button class="outline-btn" data-action="settings">調整偏好</button><div class="rejection-input"><input id="rejection-input" maxlength="120" placeholder="換個餐點想法，例如清淡雞肉飯" aria-label="輸入新的餐點想法"><button class="primary-btn" data-action="submit-rejection">重新幫我挑</button></div></div></section>`;return;}
  const catalogNote=catalogSourceLabel();
  root.innerHTML=`${renderAgentTrace(2)}<div class="results-header"><div><h2>我先替你挑了 ${recs.length} 個</h2><p>${escapeHtml(explanation)} 店家評分也會納入排序。</p><small class="catalog-note">${catalogNote}</small></div></div><div class="direct-order panel"><div><strong>想省點心力嗎？</strong><small>你可以自己選，也可以確認後直接點第一名。</small></div><button class="primary-btn" data-action="choose-top">直接點第一名</button></div><div class="dish-list">${recs.map((d,i)=>`<article class="panel dish-card"><div class="dish-art ${d.art}">${d.emoji||"🍽️"}</div><div class="dish-info"><div class="dish-kicker">${i===0?"✦ 最符合你平常喜好":d.shop}</div><h3>${escapeHtml(d.name)}</h3><p>${escapeHtml(d.shop)} ・ ${escapeHtml(d.distance)} ・ 約 ${d.eta} 分鐘・${d.openNow?"目前營業":"目前未營業"}</p><div class="dish-tags">${d.tags.slice(0,3).map(t=>`<span>${escapeHtml(t)}</span>`).join("")}${d.hits.slice(0,2).map(t=>`<span class="chip green">符合「${escapeHtml(t)}」</span>`).join("")}</div><div class="recommendation-why"><strong>為什麼推薦給你</strong><p>${escapeHtml(dishRecommendationReason(d))}</p><div class="review-heading">${d.reviewCount?`店家評價　★ ${d.reviewRating.toFixed(1)} <span>(${d.reviewCount} 則)</span>`:"店家評論　尚無評分"}</div><p class="review-summary">${escapeHtml(d.reviewSummary)}</p><small class="review-source">${state.catalogSource==="api"?"店家資料來源":"Demo 示意評論資料，未連接即時評論服務"}</small></div></div><div class="dish-meta"><span class="score">${d.score} 分</span><span class="price">$${d.price}</span><button class="choose-btn" data-action="choose" data-id="${d.id}">選這份</button></div></article>`).join("")}</div><div class="rejection-box"><button class="outline-btn" data-action="reject-all">這三個我都不想要</button>${state.rejectionMode?`<p>告訴我你現在想吃什麼，我會按你的新想法重排，也會保留過敏與忌口。</p><div class="rejection-input"><input id="rejection-input" maxlength="120" placeholder="例如：前一餐吃太油，想吃清淡雞肉麵" aria-label="輸入新的餐點想法"><button class="primary-btn" data-action="submit-rejection">重新幫我挑</button></div>`:""}</div>`;
}
function renderOrder() {
  setHeader("好選擇，剩下交給我。", "這是一筆模擬訂單，你可以推進狀態或測試配送延誤情境。", "訂單追蹤"); updateProgress(3);
  const dish=state.dish; const current=orderStages[state.orderIndex];
  root.innerHTML=`${renderAgentTrace(3)}<div class="flow-layout"><section class="panel flow-panel"><div class="selected-summary"><div><strong>${dish.emoji} ${dish.name}</strong><small>${dish.shop} ・ 模擬訂單 #SK-2609</small></div><strong>$${dish.price}</strong></div><div class="panel order-track"><div class="order-top"><h3>訂單即時狀態</h3><span class="order-number">${current}</span></div><div class="order-progress">${orderStages.map((x,i)=>`<div class="track-node ${i<state.orderIndex?"done":""} ${i===state.orderIndex?"active":""}"><i>${i<state.orderIndex?"✓":i+1}</i><span>${x}</span></div>${i<orderStages.length-1?'<div class="track-line"></div>':''}`).join("")}</div><div class="order-detail"><div class="detail-box"><small>預計送達</small><strong>${state.delay?"12:45（延遲 20 分鐘）":"12:25"}</strong></div><div class="detail-box"><small>配送地址</small><strong>中原大學・宿舍（示範）</strong></div></div>${state.delay?`<div class="delay-banner">⏱ 商家回報餐點準備時間較長，預估延後 20 分鐘。你還要繼續等嗎？<div class="choice-row"><button class="choice selected" data-action="continue">繼續等候</button><button class="choice" data-action="change">改選其他餐點</button></div></div>`:""}<div class="order-actions"><button class="outline-btn" data-action="delay">模擬延誤 +20 分</button>${state.orderIndex<orderStages.length-1?`<button class="primary-btn" data-action="advance">模擬下一狀態 →</button>`:`<button class="primary-btn" data-action="feedback">完成用餐，留下回饋 →</button>`}</div></div></section><aside class="panel aside-note"><h4>流程狀態</h4><div class="memory-item"><span class="memory-check">✓</span><span><strong>使用者已確認餐點</strong><small>推薦不會直接變成真實訂單。</small></span></div><div class="memory-item"><span class="memory-check">◷</span><span><strong>訂單狀態由模擬推進</strong><small>點擊「模擬下一狀態」即可展示長流程。</small></span></div><div class="tip-box">這一版不連接外送平台、不會真的下單或扣款。</div></aside></div>`;
}
function renderFeedback() {
  setHeader("這餐好不好吃？", "回覆一下，我會記住你的喜好。", "回饋學習"); updateProgress(4);
  root.innerHTML=`${renderAgentTrace(4)}<section class="panel feedback-panel">${state.updatedPreference?`<div class="learning-result"><span>✦</span><div><strong>記下來了</strong><p>${escapeHtml(state.updatedPreference)}</p></div></div><button class="primary-btn" data-action="recommend-again">用更新後的喜好再推薦 →</button>`:`<div class="feedback-head"><span class="feedback-emoji">🥢</span><span><h3>這餐好不好吃？</h3><p>${state.dish?.name||"這份餐點"} 的感受，我會記下來。</p></span></div><div class="choice-row"><button class="choice" data-action="feedback-answer" data-rating="5">好吃</button><button class="choice" data-action="feedback-answer" data-rating="3">普通</button><button class="choice" data-action="feedback-answer" data-rating="1">不太合胃口</button></div>`}</section>`;
}
function render() { if(state.view==="home")renderHome(); if(state.view==="needs"){state.view="recommendations";renderRecommendations();} if(state.view==="recommendations")renderRecommendations(); if(state.view==="order")renderOrder(); if(state.view==="feedback")renderFeedback(); }
function openSettings() {
  modalRoot.hidden=false;
  const schedule = resolveMealSchedule(state.profile);
  modalRoot.innerHTML=`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="settings-title"><div class="modal-header"><div><h3 id="settings-title">我的用餐偏好</h3><p>硬限制由你設定；軟偏好會隨使用慢慢學習。</p></div><button class="close-button" data-action="close-modal" aria-label="關閉">×</button></div><div class="modal-section"><h4>安全與硬限制</h4><div class="switch-row"><span>花生過敏</span><input id="allergy-peanut" type="checkbox" ${state.profile.allergies.includes("花生")?"checked":""} aria-label="花生過敏"></div><div class="switch-row"><span>不吃羊肉</span><input id="avoid-lamb" type="checkbox" ${state.profile.avoid.includes("羊肉")?"checked":""} aria-label="不吃羊肉"></div><div class="switch-row"><span>不吃辣</span><input id="no-spicy" type="checkbox" ${state.profile.noSpicy?"checked":""} aria-label="不吃辣"></div><small class="inline-note">硬限制只會依照你的明確設定修改。</small></div><div class="modal-section"><h4>定位同意與行事曆連結（選用）</h4><div class="switch-row"><span>啟用位置提醒</span><input id="location-enabled" type="checkbox" ${state.profile.locationReminder.enabled?"checked":""} aria-label="啟用位置提醒"></div><label class="location-field">定位權限（Demo 模擬）<select id="location-permission"><option value="not-requested" ${state.profile.locationReminder.permission==="not-requested"?"selected":""}>尚未詢問</option><option value="granted" ${state.profile.locationReminder.permission==="granted"?"selected":""}>已同意</option><option value="denied" ${state.profile.locationReminder.permission==="denied"?"selected":""}>已拒絕</option></select></label><label class="location-field">觸發事件<select id="location-event"><option value="arrive-work" ${state.profile.locationReminder.event==="arrive-work"?"selected":""}>到達公司範圍</option><option value="leave-home" ${state.profile.locationReminder.event==="leave-home"?"selected":""}>離開住家範圍</option></select></label><div class="switch-row"><span>連結行事曆（Demo 模擬）</span><input id="calendar-connected" type="checkbox" ${state.profile.calendarConnection.connected?"checked":""} aria-label="連結行事曆"></div><label class="location-field">行事曆授權<select id="calendar-permission"><option value="not-requested" ${state.profile.calendarConnection.permission==="not-requested"?"selected":""}>尚未詢問</option><option value="granted" ${state.profile.calendarConnection.permission==="granted"?"selected":""}>已同意</option><option value="denied" ${state.profile.calendarConnection.permission==="denied"?"selected":""}>已拒絕</option></select></label><small class="inline-note">正式版取得同意後才連結行事曆，優先讀取忙碌時段以避開會議，不需讀取事件內容。定位只用於必要地理圍欄事件，不持續輪詢或保存軌跡。此互動原型不會連接真實帳號或讀取位置。</small></div><div class="modal-section"><h4>用餐提醒時段</h4><div class="meal-editor">${Object.entries(schedule).map(([key,meal])=>`<label class="meal-editor-row"><span>${meal.label}</span><input type="time" id="meal-${key}-start" value="${meal.start}" aria-label="${meal.label}開始時間"><span>至</span><input type="time" id="meal-${key}-end" value="${meal.end}" aria-label="${meal.label}結束時間"></label>`).join("")}</div><div class="switch-row"><span>固定使用以上自訂時段</span><input id="meal-schedule-custom" type="checkbox" ${state.profile.mealScheduleCustomized?"checked":""} aria-label="固定使用以上自訂時段"></div><small class="inline-note">未設定且沒有用餐紀錄時先用建議時段；有紀錄時依各餐近期時間推估。勾選後固定使用你設定的時段。</small></div><div class="modal-section"><h4>預算上限</h4><div class="choice-row">${[150,200,250,300].map(n=>`<button class="choice ${state.profile.budget===n?"selected":""}" data-action="budget-setting" data-value="${n}">$${n}</button>`).join("")}</div></div><div class="modal-footer"><button class="outline-btn" data-action="close-modal">取消</button><button class="primary-btn" data-action="save-settings">儲存偏好</button></div></div>`;
}
function closeModal(){modalRoot.hidden=true;modalRoot.innerHTML="";}
function handleAction(action, target) {
  if(action==="home"){state.view="home";render();return;}
  if(action==="settings"){openSettings();return;}
  if(action==="close-modal"){closeModal();return;}
  if(action==="meal-prompt-start"){closeModal();handleAction("start",target);return;}
  if(action==="meal-prompt-ate"){closeModal();handleAction("ate",target);return;}
  if(action==="meal-prompt-later"){closeModal();handleAction("snooze",target);return;}
  if(action==="save-settings"){const previousSchedule=resolveMealSchedule(state.profile);const nextSchedule={};for(const [key,meal] of Object.entries(previousSchedule)){nextSchedule[key]={...meal,start:document.querySelector(`#meal-${key}-start`).value,end:document.querySelector(`#meal-${key}-end`).value};}const scheduleChanged=Object.keys(nextSchedule).some(key=>nextSchedule[key].start!==previousSchedule[key].start||nextSchedule[key].end!==previousSchedule[key].end);state.profile.mealSchedule=nextSchedule;state.profile.mealScheduleCustomized=document.querySelector("#meal-schedule-custom").checked||scheduleChanged;state.profile.allergies=document.querySelector("#allergy-peanut").checked?["花生"]:[];state.profile.avoid=document.querySelector("#avoid-lamb").checked?["羊肉"]:[];state.profile.noSpicy=document.querySelector("#no-spicy").checked;state.profile.locationReminder={...state.profile.locationReminder,enabled:document.querySelector("#location-enabled").checked,permission:document.querySelector("#location-permission").value,event:document.querySelector("#location-event").value};const calendarPermission=document.querySelector("#calendar-permission").value;state.profile.calendarConnection={permission:calendarPermission,connected:document.querySelector("#calendar-connected").checked&&calendarPermission==="granted"};persist();closeModal();render();showToast("偏好已儲存");return;}
  if(action==="budget-setting"){state.profile.budget=Number(target.dataset.value);openSettings();return;}
  if(action==="start"){state.sessionBudget=state.profile.budget;state.sessionMealType=null;state.sessionDistance=null;state.sessionHardRestrictions=[];state.sessionRequiredTerms=[];state.sessionPreferences=[];state.sessionRequireSpicy=false;state.recommendationBroadened=false;state.userRequest="";state.rejectionMode=false;state.rotation=0;state.updatedPreference="";state.dish=null;state.simulatedOrder=null;state.orderIndex=0;state.view="recommendations";render();return;}
  if(action==="snooze"){setAlarmStatus("snoozed");render();showToast("好，已記錄延後 15 分鐘（Demo 模擬）。");return;}
  if(action==="simulate-location"){const settings={...state.profile.locationReminder,alarmStatus:state.alarmStatus};const outcome=window.MealLogic.evaluateLocationReminder(settings,{type:settings.event,stableMinutes:2});if(outcome.triggered){settings.lastTriggeredAt=Date.now();state.profile.locationReminder=settings;persist();showToast("地點條件成立，已觸發一次模擬提醒。");}else{const messages={disabled:"請先在偏好設定中開啟位置提醒。",permission:"尚未取得定位同意；拒絕或未詢問時不會使用位置。","event-mismatch":"目前地點事件不符合提醒設定。",unstable:"位置事件尚未穩定 2 分鐘。","alarm-closed":"這個用餐時段已略過或記錄吃過，不再提醒。",cooldown:"剛才已提醒過，30 分鐘內不會重複打擾。"};showToast(messages[outcome.reason]||"目前不符合提醒條件。");}return;}
  if(action==="ate"){setAlarmStatus("ate");const now=new Date();const meal=getActiveMeal();state.profile.mealHistory=[...(state.profile.mealHistory||[]),{meal:meal.key,time:`${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`,dayKey:`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`,dayType:now.getDay()===0||now.getDay()===6?"weekend":"weekday",createdAt:now.toISOString()}];persist();render();showToast(`已記錄${meal.label}吃過了。`);return;}
  if(action==="record-meal"){const now=new Date();const time=document.querySelector("#meal-log-time").value;const [hours,minutes]=time.split(":").map(Number);const recordedAt=new Date(now);recordedAt.setHours(hours,minutes,0,0);state.profile.mealHistory=[...(state.profile.mealHistory||[]),{meal:document.querySelector("#meal-log-type").value,time,dayKey:`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`,dayType:now.getDay()===0||now.getDay()===6?"weekend":"weekday",createdAt:recordedAt.toISOString()}];persist();render();showToast("已記錄用餐時間，餐時建議已更新。");return;}
  if(action==="needs"){state.view="recommendations";render();return;}
  if(action==="reject-all"){state.rejectionMode=true;render();document.querySelector("#rejection-input")?.focus();return;}
  if(action==="submit-rejection"){
    const input=document.querySelector("#rejection-input");const request=input?.value.trim()||"";
    if(!request){showToast("寫下你現在想吃的方向，我就幫你重新挑。");input?.focus();return;}
    const parsed=parseRejectedPreferences(request,state.dishes);state.sessionMealType=parsed.mealType||"不限";state.sessionPreferences=parsed.preferences;state.sessionRequiredTerms=parsed.requiredTerms;state.sessionRequireSpicy=parsed.requireSpicy;state.userRequest=request;state.rejectionMode=false;state.rotation=0;render();return;
  }
  if(action==="relax-session"){state.sessionMealType="不限";state.sessionDistance=null;state.sessionBudget=Math.min(300,state.sessionBudget+50);state.view="recommendations";render();return;}
  if(action==="refresh"){state.rotation=(state.rotation+1)%3;render();return;}
  if(action==="choose-top"){const first=getRecommendations()[0];if(!first){showToast("目前沒有符合條件又營業中的店家，我陪你放寬距離或預算再找一次。");return;}handleAction("choose",{dataset:{id:String(first.id)}});return;}
  if(action==="choose"){const candidate=getRecommendations().find(d=>String(d.id)===target.dataset.id);const gate=window.MealLogic.authorizeMealAction("create-simulated-order",{explicitSelection:true,verifiedCandidate:Boolean(candidate)});if(!gate.allowed){showToast("安全檢查未通過：請從目前推薦結果選擇餐點。");return;}state.dish=candidate;const choice=recordChoice(state.profile,state.dish);state.profile=choice.profile;persist();state.simulatedOrder=createSimulatedOrder(state.dish.id);state.orderIndex=0;state.delay=false;state.view="order";render();return;}
  if(action==="advance"){const transition=transitionSimulatedOrder(state.simulatedOrder);if(!transition.accepted){showToast("這筆模擬訂單已完成，狀態不會再往後推進。");return;}state.simulatedOrder=transition.order;state.orderIndex=orderStages.indexOf(state.simulatedOrder.status);if(state.orderIndex===orderStages.length-1){state.rating=0;state.updatedPreference="";}render();return;}
  if(action==="delay"){state.delay=true;render();return;}
  if(action==="continue"){state.delay=false;showToast("已記下延長的等候時間。");render();return;}
  if(action==="change"){state.view="recommendations";state.delay=false;render();return;}
  if(action==="feedback"){state.view="feedback";render();return;}
  if(action==="feedback-answer"){
    state.rating=Number(target.dataset.rating);
    const learned=applyFeedback(state.profile,"",state.dish?.id,state.rating,"",state.dish?.tags||[]);
    state.profile=learned.profile;
    state.updatedPreference=learned.message;
    persist();render();return;
  }
  if(action==="recommend-again"){state.view="recommendations";state.rotation=0;state.updatedPreference="";render();return;}
  if(action==="orders"){if(state.dish){state.view="order";render();}else showToast("目前還沒有模擬訂單，先挑一份餐點吧。");return;}
  if(action==="browse"){state.view="recommendations";render();return;}
  if(action==="skip"){setAlarmStatus("skipped");render();showToast("好的，今天這個時段不再提醒你。");return;}
}

document.addEventListener("click",event=>{const target=event.target.closest("[data-action]");if(!target)return;handleAction(target.dataset.action,target);});
document.addEventListener("keydown",event=>{if(event.key==="Enter"&&event.target.id==="rejection-input"){event.preventDefault();handleAction("submit-rejection",event.target);}});
document.querySelector("#today-label").textContent=new Intl.DateTimeFormat("zh-TW",{weekday:"long",month:"long",day:"numeric"}).format(new Date());
render();
async function initializeDishData(){
  const catalog=await resolveDishCatalog(window.mealDataProvider,mockDishData);
  state.dishes=catalog.dishes;state.catalogSource=catalog.source;state.catalogReason=catalog.reason;
  render();
  if(state.alarmStatus==="pending"&&localStorage.getItem(promptShownKey)!=="shown"){localStorage.setItem(promptShownKey,"shown");openMealPrompt();}
}
initializeDishData();
