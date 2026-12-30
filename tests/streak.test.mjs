import { test } from "node:test";
import assert from "node:assert/strict";
import { dateKey, addDaysKey, dailyLevelForDate, recordActivityIn,
         effectiveStreak, dailyStatus } from "../src/state/streak.js";

const fresh = () => ({ actLast: null, actStreak: 0, longest: 0, days: [],
                       last: null, dailyStarted: null });

test("dateKey / addDaysKey across month boundary", () => {
  assert.equal(dateKey(new Date(2026, 11, 30)), "2026-12-30");
  assert.equal(addDaysKey("2026-12-31", 1), "2027-01-01");
  assert.equal(addDaysKey("2027-01-01", -1), "2026-12-31");
});

test("streak: first day 1, same day no double count, consecutive +1", () => {
  const st = fresh();
  assert.equal(recordActivityIn(st, "2026-12-28"), 1);
  assert.equal(recordActivityIn(st, "2026-12-28"), 1);
  assert.equal(recordActivityIn(st, "2026-12-29"), 2);
  assert.equal(recordActivityIn(st, "2026-12-30"), 3);
  assert.equal(st.longest, 3);
  assert.deepEqual(st.days, ["2026-12-28", "2026-12-29", "2026-12-30"]);
});

test("streak: missed day resets, longest kept", () => {
  const st = fresh();
  recordActivityIn(st, "2026-12-28");
  recordActivityIn(st, "2026-12-29");
  assert.equal(recordActivityIn(st, "2027-01-02"), 1);
  assert.equal(st.longest, 2);
});

test("effectiveStreak alive today/yesterday only", () => {
  const st = { actLast: "2026-12-29", actStreak: 4 };
  assert.equal(effectiveStreak(st, "2026-12-29"), 4);
  assert.equal(effectiveStreak(st, "2026-12-30"), 4);
  assert.equal(effectiveStreak(st, "2026-12-31"), 0);
});

test("dailyStatus states", () => {
  assert.equal(dailyStatus({ last: "2026-12-30", dailyStarted: null }, "2026-12-30"), "completed");
  assert.equal(dailyStatus({ last: null, dailyStarted: "2026-12-30" }, "2026-12-30"), "in-progress");
  assert.equal(dailyStatus({ last: null, dailyStarted: null }, "2026-12-30"), "ready");
});

test("dailyLevelForDate is stable and in range", () => {
  const d = new Date(2026, 11, 30);
  assert.equal(dailyLevelForDate(d), dailyLevelForDate(new Date(2026, 11, 30)));
  assert.ok(dailyLevelForDate(d) >= 31 && dailyLevelForDate(d) <= 970);
});
