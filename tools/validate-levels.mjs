#!/usr/bin/env node
/* Validates every frozen level in data/levels.json with the game's own
   decoder, board validator and solver. Exit 1 on any failure. */
import { LEVEL_DATA, decodeLevel } from "../src/game/level-data.js";
import { solvable, validateBoard } from "../src/game/solver.js";

let bad = 0, shapes = 0, arrows = 0;
const seen = new Set();
for (let n = 1; n <= LEVEL_DATA.length; n++) {
  const b = decodeLevel(n);
  arrows += b.arrows.length;
  if (b.shape) shapes++;
  const sig = LEVEL_DATA[n - 1];
  if (seen.has(sig)) { console.error(`level ${n}: duplicate board data`); bad++; }
  seen.add(sig);
  if (!validateBoard(b.arrows, b.cols, b.rows)) { console.error(`level ${n}: invalid board`); bad++; }
  else if (!solvable(b.arrows, b.cols, b.rows)) { console.error(`level ${n}: not solvable`); bad++; }
}
console.log(`${LEVEL_DATA.length} levels, ${shapes} shape boards, ` +
            `${(arrows / LEVEL_DATA.length).toFixed(1)} arrows avg, ${bad} failures`);
process.exit(bad ? 1 : 0);
