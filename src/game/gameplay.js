/* src/game/gameplay.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { key, laneCells, occMap } from "./solver.js";
import { animating, blockerMarkId, board, bufferedTapId, bumpForgiven, escapeLadder, hearts, hintIds, hintSignature, level, mistakes, pressedId, removedStack } from "../state/game-state.js";
import { damageFeedback, updateHud } from "./session.js";
import { draw } from "./renderer.js";
import { animateBump, animateEscape } from "./animation.js";
import { levelComplete, levelFailed } from "../ui/celebration.js";
import { HAPTIC, bumpSound, escapeSound, haptic, playSfx } from "../audio/audio.js";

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
  if(animating||!arrow)return;
  if(!board.arrows.some(a=>a.id===arrow.id))return;
  pressedId=null;
  const info=blockerInfo(arrow);
  if(!info){
    hintIds=new Set();hintSignature=null;blockerMarkId=null;
    escapeSound();
    haptic(HAPTIC.escape,2);
    animateEscape([arrow],()=>{
      board.arrows=board.arrows.filter(a=>a.id!==arrow.id);
      removedStack.push([arrow]);
      updateHud();draw();
      if(!board.arrows.length){bufferedTapId=null;levelComplete();return}
      if(bufferedTapId!=null){
        const next=board.arrows.find(a=>a.id===bufferedTapId);
        bufferedTapId=null;
        if(next)tryEscape(next);
      }
    });
  }else{
    const blocker=board.arrows.find(a=>a.id===info.blockerId);
    /* fairness: first bump free on the gentle opening levels and on
       every dense board from level 31 (90+ moves, 3 hearts) */
    const forgiven=(level<=5||level>=31)&&!bumpForgiven;
    if(forgiven)bumpForgiven=true;
    else{hearts--;mistakes++;}
    escapeLadder=0;
    updateHud(); /* heart loss shows immediately, not after the collide */
    if(!forgiven){
      const heartsEl=document.getElementById("hearts");
      heartsEl.classList.remove("pop");void heartsEl.offsetWidth;
      heartsEl.classList.add("pop");
      damageFeedback(hearts); /* red edge flash + shake + heart drain */
    }
    if(forgiven){playSfx("bump",0.18);haptic(HAPTIC.bump,2)}
    else{bumpSound();haptic(HAPTIC.collide,3)}
    animateBump(arrow,blocker,info.gap,()=>{
      updateHud();
      if(hearts<=0)levelFailed();
    },info.cell);
  }
}
export function starsHtml(n,still){
  return [0,1,2].map(i=>'<span class="'+(i<n?"":"empty")+(still?" static":"")+
    '" style="animation-delay:'+(i*160)+'ms">\u2605</span>').join("");
}
export function shapeLabel(shape){
  if(!shape)return null;
  if(shape==="icecream")return "Ice Cream";
  return shape.charAt(0).toUpperCase()+shape.slice(1);
}
