// B 模組：主動關心與情境提醒
// 只負責「何時提醒、提醒什麼」，不修改 A 的核心對話與推薦邏輯。
// 主系統呼叫 evaluateAlarm(state, now)，依回傳的 type/message/actions 顯示提醒即可。
// 回傳 null 代表現在不需要提醒；回傳物件時，舊欄位 type/key/index 保持相容，
// 另外加上 message、mealLabel、reason、priority、actions 供介面直接使用。

export const DEFAULT_MEAL_LABELS = ["早餐", "午餐", "晚餐", "宵夜", "點心"];

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidTime(value) {
  return typeof value === "string" && TIME_RE.test(value);
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function formatHHMM(date) {
  return String(date.getHours()).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0");
}

// 勿擾判斷，支援跨午夜（例如 23:00–07:00）。
export function inQuietTime(hhmm, start, end) {
  if (!isValidTime(hhmm) || !isValidTime(start) || !isValidTime(end)) return false;
  if (start === end) return false;
  const now = toMinutes(hhmm);
  const a = toMinutes(start);
  const b = toMinutes(end);
  return a < b ? now >= a && now < b : now >= a || now < b;
}

// 找出現在落在提醒視窗內的餐別。視窗預設為餐時後 120 分鐘（與原版相容），
// 可用 windowMinutes 縮短；多餐重疊時取最近的一餐。
export function mealWindow(now, times, windowMinutes = 120) {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) return null;
  if (!Array.isArray(times)) return null;
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let best = null;
  for (const offset of [-1, 0, 1]) {
    for (let i = 0; i < times.length; i++) {
      if (!isValidTime(times[i])) continue;
      const [h, m] = times[i].split(":").map(Number);
      const date = new Date(day);
      date.setDate(date.getDate() + offset);
      date.setHours(h, m, 0, 0);
      const delta = (now - date) / 60000;
      if (delta >= 0 && delta <= windowMinutes && (!best || delta < best.delta)) {
        best = {
          index: i,
          date,
          delta,
          key: date.getFullYear() + "-" + (date.getMonth() + 1) + "-" + date.getDate() + ":" + i,
        };
      }
    }
  }
  return best;
}

export function mealLabel(index, labels) {
  const list = Array.isArray(labels) && labels.length ? labels : DEFAULT_MEAL_LABELS;
  return list[index] || "用餐";
}

// 依行程名稱分類：社交行程提醒提前安排，忙碌行程（上課/考試/會議）
// 提醒先吃、進行中不打擾。
export function classifyEvent(summary = "") {
  const text = String(summary);
  if (/咖啡|朋友|聚會|約會|聚餐|coffee|café|cafe/i.test(text)) return "social";
  if (/上課|課程|考試|期中考|期末考|會議|開會|報告|面試|class|exam|meeting/i.test(text)) return "busy";
  return "other";
}

function mealMessage(label, delta, context) {
  if (context === "下雨且在家") return `外面下雨，${label}在家吃就好，想吃點什麼嗎？`;
  if (delta >= 60) return `${label}時間過了一陣子了，還沒吃的話先吃一點吧。`;
  if (delta >= 30) return `${label}時間到了有一會兒了，要幫你找吃的嗎？`;
  return `${label}時間到了，想吃點什麼嗎？`;
}

const MEAL_ACTIONS = [
  { label: "我吃過了", action: "already_ate" },
  { label: "30 分鐘後再提醒", action: "snooze", minutes: 30 },
  { label: "幫我推薦", action: "recommend" },
];

/**
 * 判斷現在是否需要主動提醒。
 * state 欄位：
 *  - times: 餐時陣列，如 ["08:30","12:00","18:00","22:00","15:00"]
 *  - labels: 餐別名稱（選填，預設早餐/午餐/晚餐/宵夜/點心）
 *  - active: 主動詢問開關，false 時永不提醒
 *  - closed: { [key]: true } 已確認吃過的餐
 *  - quietStart/quietEnd: 勿擾時段 "HH:MM"（選填）
 *  - events: [{ id, start, kind?, summary? }] 行事曆事件
 *  - seen: { [eventId]: true } 已提醒過的事件
 *  - home/rain: 情境布林值
 *  - snoozeUntil: { [key]: ISO時間 } 或單一 ISO 時間，延後提醒
 *  - lastRemindedAt: { [key]: ISO時間 } 上次提醒時間，配合 minIntervalMinutes 防重複
 *  - reminderCounts: { [key]: 次數 }，配合 maxReminders 設上限
 *  - windowMinutes/minIntervalMinutes/maxReminders: 選填調整
 */
export function evaluateAlarm(state = {}, now = new Date()) {
  if (!state || typeof state !== "object") return null;
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) return null;
  const {
    times = [],
    labels,
    active = true,
    closed = {},
    quietStart,
    quietEnd,
    events = [],
    seen = {},
    home = false,
    rain = false,
    snoozeUntil = {},
    lastRemindedAt = {},
    reminderCounts = {},
    windowMinutes = 120,
    minIntervalMinutes = 30,
    maxReminders = 3,
  } = state;

  if (!active) return null;
  if (inQuietTime(formatHHMM(now), quietStart, quietEnd)) return null;

  // 行事曆事件優先：開始前 60 分鐘內、尚未提醒過。
  for (const event of Array.isArray(events) ? events : []) {
    if (!event || !event.id || seen[event.id]) continue;
    const start = new Date(event.start);
    if (!Number.isFinite(start.getTime())) continue;
    const diffMinutes = (start - now) / 60000;
    if (diffMinutes > 60 || diffMinutes < -30) continue;
    const kind = event.kind === "社交行程" ? "social" : event.kind || classifyEvent(event.summary);
    if (kind === "social") {
      return {
        type: "social",
        key: event.id,
        message: "等一下有聚會，要不要先想好等一下吃什麼？",
        reason: "社交行程即將開始",
        priority: "normal",
        actions: MEAL_ACTIONS,
      };
    }
    if (kind === "busy" && diffMinutes >= 0) {
      return {
        type: "busy",
        key: event.id,
        message: "等一下有行程，要不要先吃一點再去？",
        reason: "忙碌行程即將開始，提醒提前用餐",
        priority: "normal",
        actions: MEAL_ACTIONS,
      };
    }
  }

  const meal = mealWindow(now, times, windowMinutes);
  if (!meal || closed[meal.key]) return null;

  // 延後提醒（snooze）：支援單一時間或以 key 區分。
  const snooze = typeof snoozeUntil === "string" ? snoozeUntil : snoozeUntil[meal.key];
  if (snooze && new Date(snooze) > now) return null;

  // 防重複：同一餐提醒間隔與次數上限。
  const last = lastRemindedAt[meal.key];
  if (last && (now - new Date(last)) / 60000 < minIntervalMinutes) return null;
  if ((reminderCounts[meal.key] || 0) >= maxReminders) return null;

  const label = mealLabel(meal.index, labels);
  const context = home && rain ? "下雨且在家" : "接近用餐時間";
  return {
    type: "meal",
    key: meal.key,
    index: meal.index,
    mealLabel: label,
    context,
    message: mealMessage(label, meal.delta, context),
    reason: context === "下雨且在家" ? "用餐時間且下雨在家" : "到達設定的用餐時間",
    priority: meal.delta >= 60 ? "high" : "normal",
    minutesSinceMealTime: Math.round(meal.delta),
    actions: MEAL_ACTIONS,
  };
}
