/* src/game/gameplay.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { keyboardArrowId, keyboardSelection } from "./input.js";
import { key, laneCells, occMap } from "./solver.js";
import { endMode, animating, blockerMarkId, board, bufferedTapId, escapeLadder, hearts, hintIds, hintSignature, level, mistakes, pressedId, removedStack } from "../state/game-state.js";
import { dailyAction, saveDailyAttempt, damageFeedback, updateHud } from "./session.js";
import { draw } from "./renderer.js";
import { animateBump, animateEscape } from "./animation.js";
import { levelComplete, levelFailed } from "../ui/celebration.js";
import { HAPTIC, bumpSound, escapeSound, haptic } from "../audio/audio.js";

/* ================= gameplay ================= */
/* first blocker in the arrow's own lane, or null when the way out is
   clear — the bump animation points at this real obstruction */
export function blockerInfo(arrow){
  const occ=occMap(board.arrows);
  const lane=laneCells(arrow,board.cols,board.rows);
  for(let i=0;i<lane.length;i++){
    const id=occ.get(key(lane[i][0],lane[i][1]));
    if(id!==undefined&&id!==arrow.id)
      return {blockerId:id,gap:i+1,cell:lane[i]};
  }
  return null;
}
export function tryEscape(arrow){
  if(endMode||hearts<=0||animating||!arrow)return;
  dailyAction(()=>attemptEscape(arrow));
}
function attemptEscape(arrow){
  if(animating||hearts<=0||!board.arrows.includes(arrow))return;
  pressedId=null;
  const info=blockerInfo(arrow);
  if(!info){
    hintIds=new Set();hintSignature=null;blockerMarkId=null;
    escapeSound();
    haptic(HAPTIC.escape,2);
    // Publish the accepted move under the input lock, before the animation
    // gives another tab time to request a hint against the old board.
    if(board.arrows.length>1)saveDailyAttempt(arrow);
    animateEscape([arrow],()=>{
      board.arrows=board.arrows.filter(a=>a.id!==arrow.id);
      removedStack.push([arrow]);
      updateHud();draw();
      if(!board.arrows.length){bufferedTapId=null;dailyAction(levelComplete);return}
      if(keyboardArrowId===arrow.id)keyboardSelection("Home");
      if(bufferedTapId!=null){
        const next=board.arrows.find(a=>a.id===bufferedTapId);
        bufferedTapId=null;
        if(next)tryEscape(next);
      }
    });
  }else{
    const blocker=board.arrows.find(a=>a.id===info.blockerId);
    /* every blocked collision costs exactly 1 heart, every time,
       on every level — no free first bump */
    hearts--;mistakes++;saveDailyAttempt();
    escapeLadder=0;
    updateHud(); /* heart loss shows immediately, not after the collide */
    const heartsEl=document.getElementById("hearts");
    heartsEl.classList.remove("pop");void heartsEl.offsetWidth;
    heartsEl.classList.add("pop");
    damageFeedback(hearts); /* red edge flash + shake + heart drain */
    bumpSound();haptic(HAPTIC.collide,3)
    animateBump(arrow,blocker,info.gap,()=>{
      updateHud();
      if(hearts<=0)levelFailed();
      else if(keyboardArrowId===arrow.id)keyboardSelection(0);
    },info.cell);
  }
}
export function shapeLabel(shape){
  if(!shape)return null;
  if(shape==="icecream")return "Ice Cream";
  return shape.charAt(0).toUpperCase()+shape.slice(1);
}
