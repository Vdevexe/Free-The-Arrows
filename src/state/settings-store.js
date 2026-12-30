/* src/state/settings-store.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */

/* Pure settings helpers (unit-tested in tests/). */
export function clampVol(v,fallback){
  v=parseInt(v,10);
  return Number.isFinite(v)?Math.max(0,Math.min(100,v)):fallback;
}
