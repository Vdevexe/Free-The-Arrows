import { test } from "node:test";
import assert from "node:assert/strict";
import { isCompletedIn, completedCountIn, currentLevelIn, isUnlockedIn }
  from "../src/state/progression.js";

test("fresh player: level 1 current, rest locked", () => {
  assert.equal(currentLevelIn({}, 1000), 1);
  assert.equal(isUnlockedIn({}, 1, 1000), true);
  assert.equal(isUnlockedIn({}, 2, 1000), false);
  assert.equal(completedCountIn({}), 0);
});

test("completed replayable, next unlocked, beyond locked", () => {
  const stars = { 1: 3, 2: 2, 3: 1 };
  assert.equal(currentLevelIn(stars, 1000), 4);
  assert.equal(isCompletedIn(stars, 2), true);
  assert.equal(isUnlockedIn(stars, 2, 1000), true);  // replay
  assert.equal(isUnlockedIn(stars, 4, 1000), true);  // current
  assert.equal(isUnlockedIn(stars, 5, 1000), false); // locked
  assert.equal(completedCountIn(stars), 3);
});

test("gap from old all-unlocked era: first gap is current, old wins kept", () => {
  const stars = { 1: 3, 54: 3, 1000: 2 };
  assert.equal(currentLevelIn(stars, 1000), 2);
  assert.equal(isUnlockedIn(stars, 54, 1000), true);
  assert.equal(isUnlockedIn(stars, 3, 1000), false);
});

test("all complete", () => {
  const stars = { 1: 3, 2: 3 };
  assert.equal(currentLevelIn(stars, 2), 3);
  assert.equal(isUnlockedIn(stars, 2, 2), true);
});
