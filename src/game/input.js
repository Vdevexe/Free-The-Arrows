/* src/game/input.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { key } from "./solver.js";
import { endMode, animKind, animating, board, bufferedTapId, pressedId } from "../state/game-state.js";
import { baseOx, baseOy, canvas, cellX, cellY, view, viewH, viewW } from "./session.js";
import { clampPan, draw, inverseScreen, resetView, setZoomAt, updateZoomState } from "./renderer.js";
import { blockerInfo, tryEscape } from "./gameplay.js";
import { HAPTIC, haptic, tapSound } from "../audio/audio.js";

/* ================= input: tap to release ================= */
/* Hit testing: in-cell snap. At competitor scale cells are ~12px, so
   a tap counts for the arrow occupying the tapped cell (its body and
   head are drawn inside that cell) — never a neighbouring arrow.
   Empty cells (already-cleared space) hit nothing. */
export function arrowAt(clientX,clientY){
  const r=canvas.getBoundingClientRect();
  const x=clientX-r.left,y=clientY-r.top;
  const b=inverseScreen(x,y);
  const cx=Math.round((b[0]-baseOx)/cellX);
  const cy=Math.round((b[1]-baseOy)/cellY);
  if(cx<0||cy<0||cx>=board.cols||cy>=board.rows)return null;
  /* tap must land in (or within half a cell of) that cell */
  if(Math.abs(b[0]-(baseOx+cx*cellX))>cellX*0.62||
     Math.abs(b[1]-(baseOy+cy*cellY))>cellY*0.62)return null;
  for(const a of board.arrows)
    for(const c of a.path)
      if(c[0]===cx&&c[1]===cy)return {arrow:a,dist:0,ambiguousRisk:false};
  return null;
}
/* Gesture handling (no heart is ever lost to a zoom/pan gesture):
   - tap/click an arrow -> release it the moment the finger/mouse
     lifts, however long it was held (no hold-preview path): it
     escapes if its lane is clear, otherwise it collides with the
     blocker and a heart is lost
   - drag > 12px     -> pan the board, clamped (cancels the tap)
   - two fingers     -> pinch zoom 1x-3x around the midpoint (cancels tap)
   - mouse wheel / trackpad pinch -> zoom toward the cursor */
let activePointerId=null,pressArrow=null;
let pressX=0,pressY=0;
const pointers=new Map(),consumedPointers=new Set();
let panning=false,panStart=null,pinch=null;
let lastEmptyTap={t:0,x:0,y:0};
function canvasPoint(e){
  const r=canvas.getBoundingClientRect();
  return [e.clientX-r.left,e.clientY-r.top];
}
function resetPress(){
  activePointerId=null;pressArrow=null;pressedId=null;
}
function cancelPressForGesture(){
  pressArrow=null;pressedId=null;
  if(!animating)draw();
}
function startPan(x,y){
  panning=true;
  panStart={x:pressX,y:pressY,panX:view.panX,panY:view.panY};
  movePan(x,y);
}
function movePan(x,y){
  view.panX=panStart.panX+(x-panStart.x);
  view.panY=panStart.panY+(y-panStart.y);
  clampPan();updateZoomState();
  if(!animating)draw();
}
canvas.addEventListener("pointerdown",e=>{
  if(endMode||(e.pointerType==="mouse"&&e.button!==0))return;
  keyboardArrowId=null;
  const pt=canvasPoint(e);
  pointers.set(e.pointerId,pt);
  try{canvas.setPointerCapture(e.pointerId)}catch(err){}
  if(pointers.size===2){
    /* pinch begins: cancel any tap so it can never cost a heart */
    cancelPressForGesture();
    panning=false;activePointerId=null;
    const pts=[...pointers.values()];
    const mid=[(pts[0][0]+pts[1][0])/2,(pts[0][1]+pts[1][1])/2];
    pinch={dist0:Math.max(10,Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1])),
      z0:view.z,bMid:inverseScreen(mid[0],mid[1])};
    for(const id of pointers.keys())consumedPointers.add(id);
    return;
  }
  if(pointers.size>2||consumedPointers.has(e.pointerId))return;
  activePointerId=e.pointerId;
  pressX=pt[0];pressY=pt[1];
  const hit=arrowAt(e.clientX,e.clientY);
  pressArrow=hit?hit.arrow:null;
  panning=false;
  if(!pressArrow)return;
  tapSound();
  haptic(HAPTIC.tap); /* smooth 8ms tick the moment an arrow is pressed */
  pressedId=pressArrow.id; /* blue press feedback only — no lane preview */
  if(!animating)draw();
});
canvas.addEventListener("pointermove",e=>{
  if(!pointers.has(e.pointerId))return;
  const pt=canvasPoint(e);
  pointers.set(e.pointerId,pt);
  if(pinch&&pointers.size>=2){
    const pts=[...pointers.values()];
    const mid=[(pts[0][0]+pts[1][0])/2,(pts[0][1]+pts[1][1])/2];
    const dist=Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1]);
    view.z=Math.max(1,Math.min(3,pinch.z0*dist/pinch.dist0));
    view.panX=mid[0]-viewW/2-(pinch.bMid[0]-viewW/2)*view.z;
    view.panY=mid[1]-viewH/2-(pinch.bMid[1]-viewH/2)*view.z;
    clampPan();updateZoomState();
    if(!animating)draw();
    return;
  }
  if(e.pointerId!==activePointerId)return;
  if(panning){movePan(pt[0],pt[1]);return}
  if(Math.hypot(pt[0]-pressX,pt[1]-pressY)>12){
    /* drag: pan the board, cancel the tap */
    pressArrow=null;pressedId=null;
    startPan(pt[0],pt[1]);
  }
});
canvas.addEventListener("pointerup",e=>{
  pointers.delete(e.pointerId);
  if(pinch){
    if(pointers.size<2)pinch=null;
    consumedPointers.delete(e.pointerId);
    if(!pointers.size)consumedPointers.clear();
    resetPress();
    if(!animating)draw();
    return;
  }
  if(consumedPointers.has(e.pointerId)){
    consumedPointers.delete(e.pointerId);
    if(!pointers.size)consumedPointers.clear();
    return;
  }
  if(e.pointerId!==activePointerId)return;
  if(panning){
    panning=false;resetPress();
    if(!animating)draw();
    return;
  }
  const arrow=pressArrow;
  resetPress();
  if(animating){
    /* one tap queued during an escape, re-checked when it executes */
    if(arrow&&animKind==="escape"){
      bufferedTapId=arrow.id;draw();
    }
    return;
  }
  if(!arrow){
    /* double-tap on empty space toggles zoom / fit (no buttons) */
    const now=performance.now();
    if(now-lastEmptyTap.t<340&&
       Math.hypot(pressX-lastEmptyTap.x,pressY-lastEmptyTap.y)<44){
      lastEmptyTap.t=0;
      if(view.z>1.02){resetView();draw()}
      else setZoomAt(pressX,pressY,2.2);
    }else lastEmptyTap={t:now,x:pressX,y:pressY};
    return;
  }
  lastEmptyTap.t=0;
  /* a tap/click always releases the arrow the moment the finger or
     mouse lifts, however long it was held: clear lane escapes,
     blocked lane collides and loses a heart. No preview, no cancel. */
  tryEscape(arrow);
});
canvas.addEventListener("pointercancel",e=>{
  pointers.delete(e.pointerId);
  consumedPointers.delete(e.pointerId);
  if(pointers.size<2)pinch=null;
  if(!pointers.size)consumedPointers.clear();
  panning=false;
  if(e.pointerId===activePointerId)resetPress();
  if(!animating)draw();
});
canvas.addEventListener("wheel",e=>{
  e.preventDefault();
  const pt=canvasPoint(e);
  const delta=e.deltaMode===1?e.deltaY*16:e.deltaY;
  setZoomAt(pt[0],pt[1],view.z*Math.exp(-delta*0.0016));
},{passive:false});
canvas.addEventListener("contextmenu",e=>e.preventDefault());

// Cycle in a stable reading order, including on dense boards and after Undo.
export let keyboardArrowId=null;
export function keyboardSelection(step){
  if(animating||endMode||!board?.arrows.length)return;
  const head=a=>a.path.at(-1);
  const list=board.arrows.slice().sort((a,b)=>head(a)[1]-head(b)[1]||head(a)[0]-head(b)[0]);
  const index=list.findIndex(a=>a.id===keyboardArrowId);
  const i=step==="Home"?0:step==="End"?list.length-1:
    index<0?0:(index+step+list.length)%list.length;
  const a=list[i],[x,y]=head(a);
  keyboardArrowId=a.id;
  const direction=a.dir[0]===1?"right":a.dir[0]===-1?"left":a.dir[1]===1?"down":"up";
  const [cx,cy]=px(head(a));
  if(cx<0||cy<0||cx>viewW||cy>viewH)resetView();
  document.getElementById("boardStatus").textContent=
    "Arrow "+(i+1)+" of "+list.length+", row "+(y+1)+", column "+(x+1)+
    ", pointing "+direction+". "+hearts+" hearts left.";
  draw();
}
canvas.addEventListener("focus",()=>{if(canvas.matches(":focus-visible"))keyboardSelection("Home")});
canvas.addEventListener("blur",()=>{keyboardArrowId=null;if(!animating)draw()});
canvas.addEventListener("keydown",e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||endMode||animating)return;
  const step={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1,Home:"Home",End:"End"}[e.key];
  if(step){e.preventDefault();keyboardSelection(step)}
  else if(e.key==="Enter"||e.key===" "){
    e.preventDefault();
    if(!e.repeat)tryEscape(board.arrows.find(a=>a.id===keyboardArrowId));
  }
});
