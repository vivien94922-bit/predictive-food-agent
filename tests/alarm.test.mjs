import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAlarm, mealWindow, inQuietTime, classifyEvent } from "../src/alarm.mjs";

const times = ["08:30", "12:00", "18:00", "22:00", "15:00"];
const at = (h, m = 0) => new Date(2026, 11, 21, h, m);

test("餐時到達才提醒，並附訊息、餐別與動作", () => {
  assert.equal(evaluateAlarm({ times }, at(11, 59)), null);
  const d = evaluateAlarm({ times }, at(12, 0));
  assert.equal(d.type, "meal");
  assert.equal(d.index, 1);
  assert.equal(d.mealLabel, "午餐");
  assert.match(d.message, /午餐/);
  assert.equal(d.actions.length, 3);
});

test("確認吃過後停止該餐，其他餐仍可提醒", () => {
  const key = mealWindow(at(12), times).key;
  assert.equal(evaluateAlarm({ times, closed: { [key]: true } }, at(12)), null);
  assert.equal(evaluateAlarm({ times, closed: { [key]: true } }, at(18)).mealLabel, "晚餐");
});

test("點心與宵夜有獨立餐別", () => {
  assert.equal(evaluateAlarm({ times }, at(15)).mealLabel, "點心");
  assert.equal(evaluateAlarm({ times }, at(22)).mealLabel, "宵夜");
});

test("主動詢問關閉時不提醒", () => {
  assert.equal(evaluateAlarm({ times, active: false }, at(12)), null);
});

test("勿擾時段不提醒，含跨午夜", () => {
  assert.equal(inQuietTime("23:30", "23:00", "07:00"), true);
  assert.equal(inQuietTime("06:59", "23:00", "07:00"), true);
  assert.equal(inQuietTime("07:00", "23:00", "07:00"), false);
  assert.equal(evaluateAlarm({ times, quietStart: "11:00", quietEnd: "13:00" }, at(12)), null);
});

test("延後提醒（snooze）到期前不提醒", () => {
  const key = mealWindow(at(12), times).key;
  const snoozeUntil = { [key]: at(12, 30).toISOString() };
  assert.equal(evaluateAlarm({ times, snoozeUntil }, at(12, 10)), null);
  assert.notEqual(evaluateAlarm({ times, snoozeUntil }, at(12, 31)), null);
});

test("防重複：間隔未到與次數達上限都不再提醒", () => {
  const key = mealWindow(at(12), times).key;
  assert.equal(evaluateAlarm({ times, lastRemindedAt: { [key]: at(12).toISOString() } }, at(12, 10)), null);
  assert.notEqual(evaluateAlarm({ times, lastRemindedAt: { [key]: at(12).toISOString() } }, at(12, 31)), null);
  assert.equal(evaluateAlarm({ times, reminderCounts: { [key]: 3 } }, at(12)), null);
});

test("社交行程前提醒，已看過不重複", () => {
  const events = [{ id: "e1", start: at(13).toISOString(), summary: "和朋友聚餐" }];
  const d = evaluateAlarm({ times, events }, at(12, 30));
  assert.equal(d.type, "social");
  assert.equal(evaluateAlarm({ times, events, seen: { e1: true } }, at(12, 30)).type, "meal");
});

test("忙碌行程（考試/上課）前提醒提前用餐", () => {
  assert.equal(classifyEvent("期末考"), "busy");
  const events = [{ id: "e2", start: at(13).toISOString(), summary: "資安期末考" }];
  assert.equal(evaluateAlarm({ times, events }, at(12, 30)).type, "busy");
});

test("下雨且在家有專屬訊息", () => {
  const d = evaluateAlarm({ times, home: true, rain: true }, at(12));
  assert.equal(d.context, "下雨且在家");
  assert.match(d.message, /下雨/);
});

test("過了很久才提醒時優先級提高、訊息不同", () => {
  const d = evaluateAlarm({ times }, at(13, 30));
  assert.equal(d.priority, "high");
  assert.match(d.message, /過了一陣子/);
});

test("無效輸入不 crash", () => {
  assert.equal(evaluateAlarm(null, at(12)), null);
  assert.equal(evaluateAlarm({ times: ["25:99", "abc"] }, at(12)), null);
  assert.equal(evaluateAlarm({ times }, new Date("invalid")), null);
  assert.equal(evaluateAlarm({}, at(12)), null);
});
