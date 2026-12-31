/* src/ui/controls.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { blockersWithOcc, occMap } from "../game/solver.js";
import { endMode, animToken, animating, blockerMarkId, board, bufferedTapId, dailyMode, fadeIn, hintIds, hintSignature, hintsUsed, level, removedStack } from "../state/game-state.js";
import { reducedMotion } from "./themes.js";
import { dailyAction, saveDailyAttempt, loadLevel, updateHud } from "../game/session.js";
import { draw } from "../game/renderer.js";
import { HAPTIC, haptic, hintSound, undoSound } from "../audio/audio.js";

/* ================= controls ================= */
document.getElementById("hintBtn").onclick=()=>dailyAction(()=>{
  if(endMode||animating||hintsUsed>=3||!board.arrows.length)return;
  /* free arrow whose removal unblocks the most others */
  const occ=occMap(board.arrows);
  const blockers=new Map(board.arrows.map(a=>
    [a.id,blockersWithOcc(a,occ,board.cols,board.rows)]));
  let best=null,bestScore=-1;
  for(const a of board.arrows){
    if(blockers.get(a.id).length!==0)continue;
    let score=0;
    for(const other of board.arrows){
      if(other.id===a.id)continue;
      const bl=blockers.get(other.id);
      if(bl.length===1&&bl[0]===a.id)score+=10;
      else if(bl.includes(a.id))score+=1;
    }
    if(score>bestScore){bestScore=score;best=a}
  }
  if(!best)return;
  const signature=board.arrows.map(a=>a.id).sort((x,y)=>x-y).join(",");
  const alreadyShowing=hintSignature===signature&&hintIds.has(best.id);
  if(alreadyShowing)return;
  hintIds=new Set([best.id]);
  hintSignature=signature;
  hintsUsed++;saveDailyAttempt();hintSound();updateHud();
  haptic(HAPTIC.button);
  draw();
  if(!reducedMotion){
    const token=animToken,mine=hintIds;
    (function pulse(){
      if(reducedMotion||endMode||token!==animToken||hintIds!==mine||animating||!hintIds.size)return;
      draw();requestAnimationFrame(pulse);
    })();
  }
},{refreshHint:true});
document.getElementById("undoBtn").onclick=()=>dailyAction(()=>{
  if(endMode||animating||!removedStack.length)return;
  const removed=removedStack.pop();
  board.arrows.push.apply(board.arrows,removed);
  hintIds=new Set();hintSignature=null;blockerMarkId=null;
  bufferedTapId=null;
  fadeIn={ids:new Set(removed.map(a=>a.id)),start:performance.now()};
  saveDailyAttempt();updateHud();draw();undoSound();haptic(HAPTIC.button);
  if(!reducedMotion){
    const token=animToken,mine=fadeIn;
    (function fade(){
      if(token!==animToken||fadeIn!==mine||animating)return;
      draw();
      if(performance.now()-mine.start<240)requestAnimationFrame(fade);
      else{fadeIn=null;draw()}
    })();
  }else fadeIn=null;
});
document.getElementById("restartBtn").onclick=()=>dailyAction(()=>{
  if(!endMode&&!animating){loadLevel(level,{daily:dailyMode});haptic(HAPTIC.button)}
});
