import { test } from "node:test";
import assert from "node:assert/strict";
import { clampVol } from "../src/state/settings-store.js";
import { parseStars, TOTAL } from "../src/state/persistence.js";

test("clampVol clamps 0-100 and falls back on garbage", () => {
  assert.equal(clampVol("60", 60), 60);
  assert.equal(clampVol("150", 60), 100);
  assert.equal(clampVol("-5", 60), 0);
  assert.equal(clampVol("loud", 70), 70);
  assert.equal(clampVol(null, 70), 70);
});

test("parseStars keeps only valid 0-3 ratings in range", () => {
  assert.deepEqual(parseStars({ 1: 3, 2: 0, 3: 5, 4: "3", 1001: 3 }, TOTAL),
                   { 1: 3, 2: 0 });
  assert.deepEqual(parseStars(null, TOTAL), {});
  assert.deepEqual(parseStars([1, 2], TOTAL), {});
  assert.deepEqual(parseStars("junk", TOTAL), {});
});
