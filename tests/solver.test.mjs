import { test } from "node:test";
import assert from "node:assert/strict";
import { laneCells, blockersOf, solvable, validateBoard } from "../src/game/solver.js";
import { mulberry32 } from "../src/utils/rng.js";

const arrow = (id, path) => ({
  id, path,
  dir: [path.at(-1)[0] - path.at(-2)[0], path.at(-1)[1] - path.at(-2)[1]],
});

test("laneCells runs from head to board edge", () => {
  assert.deepEqual(laneCells(arrow(0, [[0, 0], [1, 0]]), 4, 3), [[2, 0], [3, 0]]);
  assert.deepEqual(laneCells(arrow(0, [[1, 2], [1, 1]]), 4, 3), [[1, 0]]);
});

test("blockersOf finds arrows in the lane only", () => {
  const a = arrow(0, [[0, 0], [1, 0]]);
  const b = arrow(1, [[3, 1], [3, 0]]);
  const c = arrow(2, [[0, 2], [1, 2]]);
  assert.deepEqual(blockersOf(a, [a, b, c], 4, 3), [1]);
  assert.deepEqual(blockersOf(c, [a, b, c], 4, 3), []);
});

test("solvable: chain resolves, cycle does not", () => {
  const a = arrow(0, [[0, 0], [1, 0]]);       // blocked by b
  const b = arrow(1, [[3, 1], [3, 0]]);       // free (up)
  assert.equal(solvable([a, b], 4, 3), true);
  const x = arrow(0, [[0, 0], [1, 0]]);       // blocked by y
  const y = arrow(1, [[3, 0], [2, 0]]);       // blocked by x
  assert.equal(solvable([x, y], 4, 1), false);
});

test("validateBoard rejects overlaps and bad direction", () => {
  const a = arrow(0, [[0, 0], [1, 0]]);
  assert.equal(validateBoard([a], 4, 3), true);
  assert.equal(validateBoard([a, arrow(1, [[1, 1], [1, 0]])], 4, 3), false);
  assert.equal(validateBoard([{ id: 0, path: [[0, 0], [1, 0]], dir: [0, 1] }], 4, 3), false);
});

test("mulberry32 is deterministic", () => {
  const r1 = mulberry32(42), r2 = mulberry32(42);
  assert.deepEqual([r1(), r1(), r1()], [r2(), r2(), r2()]);
});
