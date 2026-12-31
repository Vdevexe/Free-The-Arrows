/* src/state/progression.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { level } from "./game-state.js";

/* Pure progression / locking logic (unit-tested in tests/).
   Unlocking derives from saved stars: a level is playable when it was
   already completed (replay) or it is the first uncompleted level. */
export function isCompletedIn(stars,n){return (stars[n]||0)>0}
export function completedCountIn(stars){
  return Object.keys(stars).filter(k=>stars[k]>0).length;
}
/* first uncompleted level; total+1 when everything is done */
export function currentLevelIn(stars,total){
  let n=1;
  while(n<=total&&(stars[n]||0)>0)n++;
  return n;
}
export function isUnlockedIn(stars,n,total){
  if(!Number.isInteger(n)||n<1||n>total)return false;
  return isCompletedIn(stars,n)||n===currentLevelIn(stars,total);
}
