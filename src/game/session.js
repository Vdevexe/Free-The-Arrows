/* src/game/session.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { difficultyForLevel, generateLevel } from "./level-data.js";
import { dateKey } from "../state/streak.js";
import { animKind, animToken, animating, blockerMarkId, board, bufferedTapId, bumpForgiven, dailyKey, dailyMode, endMode, escapeLadder, fadeIn, hearts, hintIds, hintSignature, hintsUsed, holdPreviewId, introOrder, introStart, level, mistakes, pressedId, removedStack } from "../state/game-state.js";
import { COL, reducedMotion } from "../ui/themes.js";
import { resetView, resize, runIntroLoop } from "./renderer.js";
import { cancelCelebration } from "../ui/celebration.js";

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

export function loadLevel(n,opts){
  animToken++; /* invalidate any in-flight animation callbacks */
  cancelCelebration();
  dailyMode=!!(opts&&opts.daily);
  dailyKey=dailyMode?dateKey(new Date()):null;
  level=n;board=generateLevel(n);hearts=3;mistakes=0;hintsUsed=0;endMode=null;
  removedStack=[];hintIds=new Set();hintSignature=null;
  blockerMarkId=null;pressedId=null;bufferedTapId=null;
  holdPreviewId=null;bumpForgiven=false;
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
  badge.textContent=String(hintsLeft);
  badge.style.display=hintsLeft>0?"flex":"none";
  document.getElementById("undoBtn").disabled=!removedStack.length||animating;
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
