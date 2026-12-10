const { rankDishes, applyFeedback, recordChoice } = window.MealLogic;

const dishes = [
  { id: 1, name: "舒肥雞胸溫沙拉", shop: "日常食光・健康餐盒", price: 175, eta: 22, distance: "0.8 km", emoji: "🥗", art: "sage", tags: ["清淡", "少油", "高蛋白", "熱食"], allergens: [], spicy: false, sweetness: 0 },
  { id: 2, name: "炙燒鮭魚野菜飯", shop: "小日和食堂", price: 195, eta: 28, distance: "1.2 km", emoji: "🍱", art: "rose", tags: ["清淡", "日式", "熱食"], allergens: ["魚類"], spicy: false, sweetness: 0 },
  { id: 3, name: "番茄牛肉燉飯", shop: "暖暖廚房", price: 185, eta: 25, distance: "0.9 km", emoji: "🍛", art: "yellow", tags: ["熱食", "番茄", "家常"], allergens: ["乳製品"], spicy: false, sweetness: 0 },
  { id: 4, name: "香煎雞腿便當", shop: "禾日餐盒", price: 145, eta: 19, distance: "0.5 km", emoji: "🍗", art: "", tags: ["熱食", "家常", "超值"], allergens: [], spicy: false, sweetness: 0 },
  { id: 5, name: "胡麻豆腐蕎麥麵", shop: "青禾小館", price: 160, eta: 24, distance: "1.1 km", emoji: "🍜", art: "blue", tags: ["清淡", "日式", "少油"], allergens: ["芝麻", "大豆"], spicy: false, sweetness: 0 },
  { id: 6, name: "香辣牛肉拌麵", shop: "巷口麵屋", price: 150, eta: 18, distance: "0.4 km", emoji: "🍜", art: "yellow", tags: ["濃郁", "麵食", "熱食"], allergens: ["小麥"], spicy: true, sweetness: 0 },
  { id: 7, name: "蜜汁照燒雞丼", shop: "小日和食堂", price: 165, eta: 23, distance: "1.2 km", emoji: "🍚", art: "rose", tags: ["日式", "熱食", "微甜"], allergens: ["大豆", "小麥"], spicy: false, sweetness: 0.8 },
  { id: 8, name: "香菇雞湯麵線", shop: "暖暖廚房", price: 135, eta: 21, distance: "0.9 km", emoji: "🍲", art: "sage", tags: ["清淡", "熱食", "湯品"], allergens: [], spicy: false, sweetness: 0 },
  { id: 9, name: "花生醬雞肉三明治", shop: "早安慢慢", price: 120, eta: 16, distance: "0.6 km", emoji: "🥪", art: "yellow", tags: ["輕食", "微甜"], allergens: ["花生", "小麥"], spicy: false, sweetness: 0.5 },
  { id: 10, name: "麻辣羊肉鍋", shop: "川味食堂", price: 220, eta: 35, distance: "1.8 km", emoji: "🍲", art: "rose", tags: ["濃郁", "熱食", "麻辣"], allergens: [], spicy: true, sweetness: 0 }
];

const defaultProfile = { budget: 200, allergies: ["花生"], avoid: ["羊肉"], mealTimes: ["11:30", "18:00"], soft: { "清淡": 0.86, "少油": 0.62, "熱食": 0.72, "日式": 0.5, "微甜": 0.08, "濃郁": 0.18 }, noSpicy: false, mealType: "不限" };
const saved = JSON.parse(localStorage.getItem("shike-demo-profile") || "null");
const state = { view: "home", profile: saved || structuredClone(defaultProfile), sessionBudget: (saved || defaultProfile).budget, sessionPreferences: [], sessionMealType: null, dish: null, orderIndex: 0, delay: false, rating: 0, reason: "", note: "", updatedPreference: "", rotation: 0 };
state.profile.locationReminder ||= { enabled: false, permission: "not-requested", event: "arrive-work", lastTriggeredAt: 0 };
const alarmKey = `shike-demo-alarm-${new Date().toISOString().slice(0,10)}`;
state.alarmStatus = localStorage.getItem(alarmKey) || "pending";
const orderStages = ["已送出", "商家接單", "準備中", "外送中", "已送達"];
const root = document.querySelector("#view-root");
const modalRoot = document.querySelector("#modal-root");
let toastTimer;

function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]); }
function persist() { localStorage.setItem("shike-demo-profile", JSON.stringify(state.profile)); }
function setAlarmStatus(status) { state.alarmStatus = status; localStorage.setItem(alarmKey, status); }
function showToast(message) { const toast = document.querySelector("#toast"); toast.textContent = message; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2600); }
function setHeader(title, subtitle, crumb = "今日用餐") { document.querySelector("#page-title").textContent = title; document.querySelector("#page-subtitle").textContent = subtitle; document.querySelector("#crumb-current").textContent = crumb; }
function updateProgress(step) { document.querySelectorAll(".progress-step").forEach((item) => { const n = Number(item.dataset.step); item.classList.toggle("current", n === step); item.classList.toggle("done", n < step); }); }
function renderHome() {
  setHeader("午餐時間，交給我吧。", "少問一點，多懂你一點。今天想吃什麼，我先幫你挑。"); updateProgress(0);
  const activeOrder = state.dish && state.orderIndex < orderStages.length - 1;
  const alarmMessage = { pending: "午餐時段提醒（模擬）", snoozed: "已延後 15 分鐘（模擬）", ate: "已記錄：今天這餐吃過了", skipped: "今天這個時段不再提醒" }[state.alarmStatus];
  root.innerHTML = `<div class="home-grid"><section class="hero-card"><span class="hero-kicker"><i></i> 智慧鬧鐘・午餐時段</span><h2>${state.alarmStatus === "ate" ? "已經吃過午餐了。" : state.alarmStatus === "skipped" ? "今天先不提醒你。" : "差不多該吃飯了，<br>要幫你找點好吃的嗎？"}</h2><p>${activeOrder ? "你有一筆尚未完成的模擬用餐流程，請先回到訂單追蹤。" : "我會記得你的飲食限制，直接整理幾個合適選擇。"}</p><div class="hero-actions">${activeOrder ? `<button class="primary-btn" data-action="orders">繼續訂單追蹤 →</button>` : `<button class="primary-btn" data-action="start">開始找餐 <span>→</span></button><button class="secondary-btn" data-action="snooze">延後 15 分鐘</button><button class="secondary-btn" data-action="ate">已經吃過</button><button class="secondary-btn" data-action="skip">今天略過</button>`}</div><div class="hero-art" aria-hidden="true">🍜</div><div class="alarm-meta">${alarmMessage}・非系統通知</div></section>
  <section class="panel side-card"><div class="card-title-row"><span class="card-title">我的用餐時段</span><button class="tiny-link" data-action="settings">調整</button></div><div class="meal-window">依照你的日常節奏，安靜地提醒</div><div class="time-rail"><div class="time-point"><i></i><strong>${escapeHtml(state.profile.mealTimes[0])}</strong></div><div class="time-dash"></div><div class="time-point"><i></i><strong>${escapeHtml(state.profile.mealTimes[1])}</strong></div></div><div class="time-caption"><span>午餐</span><span>晚餐</span></div><div class="preference-row">${state.profile.allergies.map(x=>`<span class="chip green">🔒 ${escapeHtml(x)}過敏</span>`).join("")}${state.profile.avoid.map(x=>`<span class="chip">不吃${escapeHtml(x)}</span>`).join("")}<span class="chip orange">預算 $${state.profile.budget} 內</span></div></section></div>
  <div class="section-heading"><div><h3>我記得你的喜好</h3><p>從你設定與過往選擇整理而來，可隨時調整</p></div><button data-action="settings">管理偏好 →</button></div>
  <div class="insight-row"><div class="panel insight-card"><span class="insight-icon">☘</span><span><strong>偏好清淡少油</strong><small>近期選擇 4 次</small></span></div><div class="panel insight-card"><span class="insight-icon peach">◉</span><span><strong>通常選熱食</strong><small>已套用在今天推薦</small></span></div><div class="panel insight-card"><span class="insight-icon yellow">↗</span><span><strong>平均等候 25 分鐘</strong><small>不會推薦太遠的餐點</small></span></div></div>
  <section class="panel location-card"><div><strong>依地點提醒</strong><p>${state.profile.locationReminder.enabled ? "功能已開啟（互動原型）" : "目前關閉；不會使用定位"}</p><small>Demo 不讀取真實位置、不在背景追蹤。正式功能僅在鬧鐘啟用時接收地理圍欄事件。</small></div><button class="outline-btn" data-action="simulate-location">模擬一次地點事件</button></section>`;
}
function renderNeeds() {
  setHeader("今天有什麼特別想吃的？", "我已經帶入你的飲食限制與偏好，只需補充今天不同的地方。", "確認需求"); updateProgress(1);
  root.innerHTML = `<div class="flow-layout"><section class="panel flow-panel"><h2 class="flow-title">今天的需求</h2><p class="flow-lead">不想回答也沒關係，我會先依照平常偏好幫你找。</p>
    <div class="form-group"><div class="form-label">想吃哪一類 <small>可略過</small></div><div class="choice-row" data-choice="mealType">${["不限", "飯類", "麵食", "輕食"].map(x => `<button class="choice ${state.profile.mealType === x ? "selected" : ""}" data-value="${x}">${x}</button>`).join("")}</div></div>
    <div class="form-group"><div class="form-label">今天的口味方向 <small>可複選・軟偏好</small></div><div class="choice-row" data-choice="todayTaste">${["清淡一點", "想吃熱食", "來點濃郁", "少糖"].map((x,i)=>`<button class="choice ${i<2?"selected":""}" data-value="${["清淡","熱食","濃郁","少糖"][i]}">${x}</button>`).join("")}</div></div>
    <div class="form-group"><div class="form-label">今天的預算 <small>本次推薦上限</small></div><div class="budget-control"><span class="inline-note">$100</span><input id="budget-range" type="range" min="100" max="300" step="10" value="${state.sessionBudget}" aria-label="今天預算上限"><span class="budget-value" id="budget-value">$${state.sessionBudget}</span></div></div>
    <div class="form-group"><div class="form-label">已套用的飲食限制 <small>安全條件不會被偏好覆蓋</small></div><div class="choice-row">${state.profile.allergies.map(x=>`<span class="choice locked">🔒 ${escapeHtml(x)}過敏</span>`).join("")}${state.profile.avoid.map(x=>`<span class="choice locked">不吃${escapeHtml(x)}</span>`).join("")}</div></div>
    <div class="form-actions"><button class="back-button" data-action="home">← 返回</button><button class="primary-btn" data-action="recommend">直接幫我推薦 <span>→</span></button></div></section>
    <aside class="panel aside-note"><h4>我會這樣幫你挑</h4><div class="memory-item"><span class="memory-check">✓</span><span><strong>先保留硬限制</strong><small>過敏、忌口和預算不符合就不會推薦。</small></span></div><div class="memory-item"><span class="memory-check">✦</span><span><strong>再依喜好排序</strong><small>清淡與熱食會稍微排前面，並附上原因。</small></span></div><div class="tip-box">💡 今天的選擇只調整本次推薦，不會自動改掉你的長期偏好。</div></aside></div>`;
  document.querySelector("#budget-range").addEventListener("input", (event) => { document.querySelector("#budget-value").textContent = `$${event.target.value}`; state.sessionBudget = Number(event.target.value); });
  document.querySelectorAll('[data-choice="mealType"] .choice').forEach(btn=>btn.addEventListener("click",()=>{document.querySelectorAll('[data-choice="mealType"] .choice').forEach(b=>b.classList.remove("selected"));btn.classList.add("selected");state.sessionMealType=btn.dataset.value;}));
  document.querySelectorAll('[data-choice="todayTaste"] .choice').forEach(btn=>btn.addEventListener("click",()=>btn.classList.toggle("selected")));
}
function getRecommendations() {
  return rankDishes(dishes, { ...state.profile, budget: state.sessionBudget, mealType: state.sessionMealType || state.profile.mealType }, { selectedPreferences: state.sessionPreferences, rotation: state.rotation });
}
function renderRecommendations() {
  setHeader("我替你挑好了。", "先確認不踩飲食限制，再依你喜歡的清淡熱食排序。", "挑選餐點"); updateProgress(2);
  const recs=getRecommendations();
  if(!recs.length){root.innerHTML=`<section class="panel empty-state"><div class="empty-icon">🍽️</div><h3>目前沒有符合條件的餐點</h3><p>你可以自行放寬今天的餐別或預算，再試一次。過敏與忌口不會自動放寬。</p><div class="form-actions"><button class="outline-btn" data-action="needs">修改今天的條件</button><button class="primary-btn" data-action="relax-session">餐別不限、預算加 $50</button></div></section>`;return;}
  root.innerHTML=`<div class="results-header"><div><h2>為你找到 ${recs.length} 個合適選擇</h2><p>已排除過敏與忌口餐點・依你的軟偏好排序</p></div><div class="result-toolbar"><button class="outline-btn" data-action="needs">修改需求</button><button class="soft-btn" data-action="refresh">↻ 換一批</button></div></div><div class="dish-list">${recs.map((d,i)=>`<article class="panel dish-card"><div class="dish-art ${d.art}">${d.emoji}</div><div class="dish-info"><div class="dish-kicker">${i===0?"✦ 最符合你今天的偏好":d.shop}</div><h3>${d.name}</h3><p>${d.shop} ・ ${d.distance} ・ 約 ${d.eta} 分鐘</p><div class="dish-tags">${d.tags.slice(0,3).map(t=>`<span>${t}</span>`).join("")}${d.hits.slice(0,2).map(t=>`<span class="chip green">符合「${t}」</span>`).join("")}</div></div><div class="dish-meta"><span class="score">${d.score} 分</span><span class="price">$${d.price}</span><button class="choose-btn" data-action="choose" data-id="${d.id}">選這份</button></div></article>`).join("")}</div><div class="tip-box" style="margin-top:13px">推薦分數會看口味符合度、價格與預估時間；過敏與忌口是硬限制，不會被分數抵銷。</div>`;
}
function renderOrder() {
  setHeader("好選擇，剩下交給我。", "這是一筆模擬訂單，你可以推進狀態或測試配送延誤情境。", "訂單追蹤"); updateProgress(3);
  const dish=state.dish; const current=orderStages[state.orderIndex];
  root.innerHTML=`<div class="flow-layout"><section class="panel flow-panel"><div class="selected-summary"><div><strong>${dish.emoji} ${dish.name}</strong><small>${dish.shop} ・ 模擬訂單 #SK-2609</small></div><strong>$${dish.price}</strong></div><div class="panel order-track"><div class="order-top"><h3>訂單即時狀態</h3><span class="order-number">${current}</span></div><div class="order-progress">${orderStages.map((x,i)=>`<div class="track-node ${i<state.orderIndex?"done":""} ${i===state.orderIndex?"active":""}"><i>${i<state.orderIndex?"✓":i+1}</i><span>${x}</span></div>${i<orderStages.length-1?'<div class="track-line"></div>':''}`).join("")}</div><div class="order-detail"><div class="detail-box"><small>預計送達</small><strong>${state.delay?"12:45（延遲 20 分鐘）":"12:25"}</strong></div><div class="detail-box"><small>配送地址</small><strong>中原大學・宿舍（示範）</strong></div></div>${state.delay?`<div class="delay-banner">⏱ 商家回報餐點準備時間較長，預估延後 20 分鐘。你還要繼續等嗎？<div class="choice-row"><button class="choice selected" data-action="continue">繼續等候</button><button class="choice" data-action="change">改選其他餐點</button></div></div>`:""}<div class="order-actions"><button class="outline-btn" data-action="delay">模擬延誤 +20 分</button>${state.orderIndex<orderStages.length-1?`<button class="primary-btn" data-action="advance">模擬下一狀態 →</button>`:`<button class="primary-btn" data-action="feedback">完成用餐，留下回饋 →</button>`}</div></div></section><aside class="panel aside-note"><h4>流程狀態</h4><div class="memory-item"><span class="memory-check">✓</span><span><strong>使用者已確認餐點</strong><small>推薦不會直接變成真實訂單。</small></span></div><div class="memory-item"><span class="memory-check">◷</span><span><strong>訂單狀態由模擬推進</strong><small>點擊「模擬下一狀態」即可展示長流程。</small></span></div><div class="tip-box">這一版不連接外送平台、不會真的下單或扣款。</div></aside></div>`;
}
function renderFeedback() {
  setHeader("這餐還合你胃口嗎？", "你的回饋會幫我修正偏好，不需要長篇打字。", "回饋學習"); updateProgress(4);
  const reasons=["太甜", "太貴", "太慢", "不夠清淡", "不喜歡口感", "份量不合"];
  root.innerHTML=`<div class="flow-layout"><section class="panel feedback-panel">${state.updatedPreference?`<div class="learning-result"><span>✦</span><div><strong>偏好已更新</strong><p>${escapeHtml(state.updatedPreference)} 下一次推薦會套用這項調整。</p></div></div><button class="primary-btn" data-action="recommend-again">用更新後偏好再推薦 →</button>`:`<div class="feedback-head"><span class="feedback-emoji">🥢</span><span><h3>這次的 ${state.dish.name} 如何？</h3><p>選一個評分，再點選原因就完成了。</p></span></div><div class="form-label">整體滿意度</div><div class="stars">${[1,2,3,4,5].map(i=>`<button class="star ${i<=state.rating?"active":""}" data-action="rate" data-rating="${i}" aria-label="${i} 星">★</button>`).join("")}</div><div class="form-label" style="margin-top:18px">有需要我記住的地方嗎？ <small>可選一項</small></div><div class="choice-row">${reasons.map(x=>`<button class="reason-chip ${state.reason===x?"selected":""}" data-action="reason" data-value="${x}">${x}</button>`).join("")}</div><textarea class="textarea" id="feedback-note" placeholder="也可以補充一句，例如：湯頭有點鹹…">${escapeHtml(state.note)}</textarea><div class="form-actions"><button class="back-button" data-action="home">稍後再說</button><button class="primary-btn" data-action="submit-feedback">送出回饋 →</button></div>`}</section><aside class="panel aside-note"><h4>我會怎麼學習？</h4><div class="memory-item"><span class="memory-check">1</span><span><strong>記下評價與原因</strong><small>例如「太甜」，會連結到甜度偏好。</small></span></div><div class="memory-item"><span class="memory-check">2</span><span><strong>只修正相關偏好</strong><small>不會因為一次不喜歡，就改掉其他條件。</small></span></div><div class="tip-box">你的過敏與忌口是安全條件，不會被一般回饋自動刪除。</div></aside></div>`;
}
function render() { if(state.view==="home")renderHome(); if(state.view==="needs")renderNeeds(); if(state.view==="recommendations")renderRecommendations(); if(state.view==="order")renderOrder(); if(state.view==="feedback")renderFeedback(); }
function openSettings() {
  modalRoot.hidden=false;
  modalRoot.innerHTML=`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="settings-title"><div class="modal-header"><div><h3 id="settings-title">我的用餐偏好</h3><p>硬限制由你設定；軟偏好會隨使用慢慢學習。</p></div><button class="close-button" data-action="close-modal" aria-label="關閉">×</button></div><div class="modal-section"><h4>安全與硬限制</h4><div class="switch-row"><span>花生過敏</span><input id="allergy-peanut" type="checkbox" ${state.profile.allergies.includes("花生")?"checked":""} aria-label="花生過敏"></div><div class="switch-row"><span>不吃羊肉</span><input id="avoid-lamb" type="checkbox" ${state.profile.avoid.includes("羊肉")?"checked":""} aria-label="不吃羊肉"></div><div class="switch-row"><span>不吃辣</span><input id="no-spicy" type="checkbox" ${state.profile.noSpicy?"checked":""} aria-label="不吃辣"></div><small class="inline-note">硬限制只會依照你的明確設定修改。</small></div><div class="modal-section"><h4>依地點觸發提醒（選用）</h4><div class="switch-row"><span>啟用位置提醒</span><input id="location-enabled" type="checkbox" ${state.profile.locationReminder.enabled?"checked":""} aria-label="啟用位置提醒"></div><label class="location-field">定位權限（Demo 模擬）<select id="location-permission"><option value="not-requested" ${state.profile.locationReminder.permission==="not-requested"?"selected":""}>尚未詢問</option><option value="granted" ${state.profile.locationReminder.permission==="granted"?"selected":""}>已同意</option><option value="denied" ${state.profile.locationReminder.permission==="denied"?"selected":""}>已拒絕</option></select></label><label class="location-field">觸發事件<select id="location-event"><option value="arrive-work" ${state.profile.locationReminder.event==="arrive-work"?"selected":""}>到達公司範圍</option><option value="leave-home" ${state.profile.locationReminder.event==="leave-home"?"selected":""}>離開住家範圍</option></select></label><small class="inline-note">只在鬧鐘啟用時使用事件式地理圍欄，不持續輪詢或保存移動軌跡。事件需穩定 2 分鐘才成立，同一事件 30 分鐘內不重複提醒。此互動原型不讀取真實位置。</small></div><div class="modal-section"><h4>平常用餐時間</h4><div class="choice-row"><label class="choice">午餐 <input id="lunch-time" type="time" value="${state.profile.mealTimes[0]}" style="border:0;background:transparent;font:inherit"></label><label class="choice">晚餐 <input id="dinner-time" type="time" value="${state.profile.mealTimes[1]}" style="border:0;background:transparent;font:inherit"></label></div></div><div class="modal-section"><h4>預算上限</h4><div class="choice-row">${[150,200,250,300].map(n=>`<button class="choice ${state.profile.budget===n?"selected":""}" data-action="budget-setting" data-value="${n}">$${n}</button>`).join("")}</div></div><div class="modal-footer"><button class="outline-btn" data-action="close-modal">取消</button><button class="primary-btn" data-action="save-settings">儲存偏好</button></div></div>`;
}
function closeModal(){modalRoot.hidden=true;modalRoot.innerHTML="";}
function handleAction(action, target) {
  if(action==="home"){state.view="home";render();return;}
  if(action==="settings"){openSettings();return;}
  if(action==="close-modal"){closeModal();return;}
  if(action==="save-settings"){state.profile.mealTimes=[document.querySelector("#lunch-time").value,document.querySelector("#dinner-time").value];state.profile.allergies=document.querySelector("#allergy-peanut").checked?["花生"]:[];state.profile.avoid=document.querySelector("#avoid-lamb").checked?["羊肉"]:[];state.profile.noSpicy=document.querySelector("#no-spicy").checked;state.profile.locationReminder={...state.profile.locationReminder,enabled:document.querySelector("#location-enabled").checked,permission:document.querySelector("#location-permission").value,event:document.querySelector("#location-event").value};persist();closeModal();render();showToast("偏好已儲存");return;}
  if(action==="budget-setting"){state.profile.budget=Number(target.dataset.value);openSettings();return;}
  if(action==="start"){state.sessionBudget=state.profile.budget;state.sessionMealType=null;state.sessionPreferences=[];state.view="needs";render();return;}
  if(action==="snooze"){setAlarmStatus("snoozed");render();showToast("好，已記錄延後 15 分鐘（Demo 模擬）。");return;}
  if(action==="simulate-location"){const settings={...state.profile.locationReminder,alarmStatus:state.alarmStatus};const outcome=window.MealLogic.evaluateLocationReminder(settings,{type:settings.event,stableMinutes:2});if(outcome.triggered){settings.lastTriggeredAt=Date.now();state.profile.locationReminder=settings;persist();showToast("地點條件成立，已觸發一次模擬提醒。");}else{const messages={disabled:"請先在偏好設定中開啟位置提醒。",permission:"尚未取得定位同意；拒絕或未詢問時不會使用位置。","event-mismatch":"目前地點事件不符合提醒設定。",unstable:"位置事件尚未穩定 2 分鐘。","alarm-closed":"這個用餐時段已略過或記錄吃過，不再提醒。",cooldown:"剛才已提醒過，30 分鐘內不會重複打擾。"};showToast(messages[outcome.reason]||"目前不符合提醒條件。");}return;}
  if(action==="ate"){setAlarmStatus("ate");render();showToast("已記錄今天這餐吃過了。");return;}
  if(action==="needs"){state.view="needs";render();return;}
  if(action==="recommend"){state.sessionPreferences=[...document.querySelectorAll('[data-choice="todayTaste"] .choice.selected')].map(x=>x.dataset.value);state.rotation=0;state.view="recommendations";render();return;}
  if(action==="relax-session"){state.sessionMealType=null;state.sessionBudget=Math.min(300,state.sessionBudget+50);state.view="recommendations";render();return;}
  if(action==="refresh"){state.rotation=(state.rotation+1)%3;render();return;}
  if(action==="choose"){state.dish=dishes.find(d=>d.id===Number(target.dataset.id));const choice=recordChoice(state.profile,state.dish);state.profile=choice.profile;persist();state.orderIndex=0;state.delay=false;state.view="order";render();return;}
  if(action==="advance"){if(state.orderIndex<orderStages.length-1)state.orderIndex++;if(state.orderIndex===orderStages.length-1){state.view="feedback";state.rating=0;state.reason="";state.updatedPreference="";}render();return;}
  if(action==="delay"){state.delay=true;render();return;}
  if(action==="continue"){state.delay=false;showToast("已記下延長的等候時間。");render();return;}
  if(action==="change"){state.view="recommendations";state.delay=false;render();return;}
  if(action==="feedback"){state.view="feedback";render();return;}
  if(action==="rate"){state.rating=Number(target.dataset.rating);render();return;}
  if(action==="reason"){state.reason=state.reason===target.dataset.value?"":target.dataset.value;state.note=document.querySelector("#feedback-note")?.value||state.note;render();return;}
  if(action==="submit-feedback"){
    state.note=document.querySelector("#feedback-note")?.value||"";
    if(!state.rating&&!state.reason&&!state.note){showToast("點一個評分或回饋原因就可以送出喔。");return;}
    const learned=applyFeedback(state.profile,state.reason,state.dish?.id,state.rating,state.note);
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
document.addEventListener("input",event=>{if(event.target.id==="feedback-note")state.note=event.target.value;});
document.querySelector("#today-label").textContent=new Intl.DateTimeFormat("zh-TW",{weekday:"long",month:"long",day:"numeric"}).format(new Date());
render();
