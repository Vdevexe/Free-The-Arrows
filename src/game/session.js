import { keyboardArrowId } from "./input.js";
import { blockersOf } from "./solver.js";
import { currentLevel, clearGameRoute, renderHome, loadDailyState, saveDailyState } from "../ui/home.js";
/* src/game/session.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { difficultyForLevel, generateLevel } from "./level-data.js";
import { TOTAL, store, profileCurrent } from "../state/persistence.js";
import { dateKey, dailyLevelForDate } from "../state/streak.js";
import { animKind, animToken, animating, blockerMarkId, board, bufferedTapId, dailyKey, dailyMode, endMode, escapeLadder, fadeIn, hearts, hintIds, hintSignature, hintsUsed, introOrder, introStart, level, mistakes, pressedId, removedStack } from "../state/game-state.js";
import { COL, reducedMotion } from "../ui/themes.js";
import { resetView, resize, runIntroLoop } from "./renderer.js";
import { cancelEndEffects } from "../ui/celebration.js";

export const canvas=document.getElementById("board"),ctx=canvas.getContext("2d");
export let cellX=48,cellY=64,baseOx=0,baseOy=0,viewW=0,viewH=0,dpr=1;
/* zoom/pan view: screen = centre + (base - centre) * z + pan */
export const view={z:1,panX:0,panY:0};
export const HEART_PATH="M12 21s-7.5-4.9-10-9.3C.4 8.6 2.3 4.5 6.2 4.5c2.2 0 3.7 1.2 4.6 2.6.4.7 1 .7 1.4 0 .9-1.4 2.4-2.6 4.6-2.6 3.9 0 5.8 4.1 4.2 7.2C19.5 16.1 12 21 12 21z";
export function heartSvg(full){
  return full
    ?'<svg viewBox="0 0 24 24" fill="'+COL.red+'" aria-hidden="true"><path d="'+HEART_PATH+'" transform="scale(.92) translate(1,0)"/></svg>'
    :'<svg viewBox="0 0 24 24" fill="none" stroke="'+COL.emptyHeart+'" stroke-width="1.8" aria-hidden="true"><path d="'+HEART_PATH+'" transform="scale(.92) translate(1,0)"/></svg>';
}

// Compare against the exact snapshot we loaded, including Undo and Restart.
// Reading a peer's move must never publish a second copy back to that peer.
let dailySnapshot=null;
export function syncDailyAttempt(){
  if(!dailyMode||endMode||!profileCurrent()||dateKey(new Date())!==dailyKey)return false;
  const latest=store.get("fta_attempt",null);
  if(latest===dailySnapshot)return false;
  if(latest===null){
    // Another tab finished or lost this attempt.
    clearGameRoute();
    loadLevel(Math.min(currentLevel(),TOTAL));
    document.getElementById("homeOverlay").classList.add("show");
    renderHome();
  }else{
    loadLevel(level,{daily:true,resume:true});
  }
  return true;
}

// Recheck storage inside the lock even if the storage event hasn't arrived.
// Never apply a queued move to a different board. Hints can be recomputed.
export function dailyAction(action,{refreshHint=false}={}){
  if(!dailyMode)return action();
  const token=animToken;
  const run=()=>{
    if(token!==animToken||!profileCurrent()||endMode)return;
    if(syncDailyAttempt()&&(!refreshHint||!dailyMode))return;
    action();
  };
  if(!navigator.locks?.request)return run();
  let entered=false;
  return navigator.locks.request("fta-daily",()=>{entered=true;run()}).catch(error=>{
    if(entered)throw error;
    run(); // Lock access denied in a restricted WebView.
  });
}

// Persist compact arrow IDs, not generated geometry. Restore only a legal
// sequence for this date's frozen level, with a nonempty board left.
export function saveDailyAttempt(escaping){
  if(!dailyMode||!profileCurrent()||dateKey(new Date())!==dailyKey)return;
  if(hearts<=0||!board.arrows.length){
    dailySnapshot=null;
    store.remove("fta_attempt");
    const st=loadDailyState();
    if(st.dailyStarted===dailyKey){st.dailyStarted=null;saveDailyState(st)}
    return;
  }
  const removed=removedStack.map(group=>group[0].id);
  if(escaping)removed.push(escaping.id);
  const snapshot=JSON.stringify({date:dailyKey,level,mistakes,hintsUsed,removed});
  store.set("fta_attempt",snapshot);
  dailySnapshot=store.get("fta_attempt",null)===snapshot?snapshot:null;
}
function resumeDaily(){
  let a;
  try{a=JSON.parse(dailySnapshot)}catch{return}
  if(!a||a.level!==level||a.date!==dailyKey||!Array.isArray(a.removed)||
    a.removed.length>=board.arrows.length||!Number.isInteger(a.mistakes)||
    a.mistakes<0||a.mistakes>2||!Number.isInteger(a.hintsUsed)||
    a.hintsUsed<0||a.hintsUsed>3)return;
  const rem=board.arrows.slice(),stack=[];
  for(const id of a.removed){
    const i=rem.findIndex(arrow=>arrow.id===id);
    if(i<0||blockersOf(rem[i],rem,board.cols,board.rows).length)return;
    stack.push(rem.splice(i,1));
  }
  board.arrows=rem;removedStack=stack;
  mistakes=a.mistakes;hearts=3-mistakes;hintsUsed=a.hintsUsed;
  return true;
}
export function loadLevel(n,opts){
  keyboardArrowId=null;
  animToken++; /* invalidate any in-flight animation callbacks */
  cancelEndEffects();
  document.getElementById("endOverlay").classList.remove("show");
  dailyMode=!!(opts&&opts.daily);
  const today=new Date();
  dailyKey=dailyMode?dateKey(today):null;
  if(dailyMode)n=dailyLevelForDate(today);
  level=n;board=generateLevel(n);hearts=3;mistakes=0;hintsUsed=0;endMode=null;
  removedStack=[];hintIds=new Set();hintSignature=null;
  blockerMarkId=null;pressedId=null;bufferedTapId=null;
  animating=false;animKind=null;escapeLadder=0;
  document.getElementById("damageFlash").classList.remove("show");
  document.getElementById("app").classList.remove("shake");
  introStart=performance.now();
  introOrder=new Map(board.arrows.slice().sort((a,b)=>{
    const ca=a.path[Math.floor(a.path.length/2)],cb=b.path[Math.floor(b.path.length/2)];
    const da=Math.hypot(ca[0]-board.cols/2,ca[1]-board.rows/2);
    const db=Math.hypot(cb[0]-board.cols/2,cb[1]-board.rows/2);
    return da-db;
  }).map((a,i)=>[a.id,i]));
  if(dailyMode){
    dailySnapshot=store.get("fta_attempt",null);
    const restored=opts.resume&&resumeDaily();
    const st=loadDailyState();
    if(st.last!==dailyKey&&st.dailyStarted!==dailyKey){st.dailyStarted=dailyKey;saveDailyState(st)}
    if(!restored)saveDailyAttempt();
  }
  fadeIn=null;
  document.getElementById("levelLabel").textContent=
    dailyMode?"Daily":"Level "+n;
  const diff=difficultyForLevel(n);
  const diffEl=document.getElementById("diffLabel");
  diffEl.textContent=diff;
  diffEl.className=diff==="Super Hard"?"super":diff==="Hard"?"hard":"";
  const pill=document.getElementById("topPill");
  pill.classList.remove("pop");void pill.offsetWidth;pill.classList.add("pop");
  resetView();
  updateHud();
  const bw=document.getElementById("boardWrap");
  bw.classList.remove("enter");void bw.offsetWidth;bw.classList.add("enter");
  resize();runIntroLoop();
}
export function updateHud(){
  const heartsEl=document.getElementById("hearts");
  heartsEl.innerHTML=[0,1,2].map(i=>heartSvg(i<hearts)).join("");
  heartsEl.setAttribute("aria-label",hearts+" of 3 hearts");
  /* 1 heart left: persistent pulsing red edge warning (stops on
     restart, on undo/restart restoring hearts, and on level complete) */
  const lowHealth=hearts===1&&endMode!=="complete";
  heartsEl.classList.toggle("low",lowHealth);
  document.getElementById("app").classList.toggle("low-health",lowHealth);
  const total=board?board.arrows.length+removedStack.flat().length:1;
  const done=removedStack.flat().length;
  const pct=total?Math.round(done/total*100):0;
  document.getElementById("progressFill").style.width=pct+"%";
  document.getElementById("progress").setAttribute("aria-valuenow",String(pct));
  const left=board?board.arrows.length:0;
  const leftEl=document.getElementById("leftLabel");
  const leftText=String(left);
  if(leftEl.textContent!==leftText){
    leftEl.textContent=leftText;
    document.getElementById("arrowCount").setAttribute("aria-label",
      left+(left===1?" arrow":" arrows")+" left");
    if(!reducedMotion){leftEl.classList.remove("tick");
      void leftEl.offsetWidth;leftEl.classList.add("tick");}
  }
  leftEl.classList.toggle("few",left>0&&left<=3);
  const badge=document.getElementById("hintBadge");
  const hintsLeft=Math.max(0,3-hintsUsed);
  document.getElementById("hintBtn").disabled=!!endMode||!hintsLeft;
  badge.textContent=String(hintsLeft);
  badge.style.display=hintsLeft>0?"flex":"none";
  document.getElementById("undoBtn").disabled=!!endMode||!removedStack.length||animating;
  document.getElementById("menuBtn").disabled=animating;
  if(board)canvas.setAttribute("aria-label",
    "Puzzle board, "+(dailyMode?"daily puzzle":"level "+level)+", "+
    board.arrows.length+" arrows remaining, "+hearts+
    " hearts. Tap an arrow to free it.");
}

/* red damage flash + small shake when a heart is lost */
export let damageFlashTimer=null;
export function damageFeedback(lostHeartIndex){
  const flash=document.getElementById("damageFlash");
  flash.classList.remove("show");void flash.offsetWidth;
  flash.classList.add("show");
  clearTimeout(damageFlashTimer);
  damageFlashTimer=setTimeout(()=>flash.classList.remove("show"),480);
  if(!reducedMotion){
    const app=document.getElementById("app");
    app.classList.remove("shake");void app.offsetWidth;
    app.classList.add("shake");
    setTimeout(()=>app.classList.remove("shake"),340);
  }
  const lost=document.getElementById("hearts").children[lostHeartIndex];
  if(lost)lost.classList.add("lost");
}
