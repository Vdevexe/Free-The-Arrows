/* src/ui/celebration.js — Level Complete modal; see docs/ARCHITECTURE.md */
import { mulberry32 } from "../utils/rng.js";
import { TOTAL, saveBestScore } from "../state/persistence.js";
import { animKind, animating, board, dailyMode, endActionTaken, endCountRaf, endMode, endNextAction, endTimers, hearts, hintsUsed, level, mistakes, pendingUnlock, removedStack } from "../state/game-state.js";
import { COL, reducedMotion, starsByLevel } from "./themes.js";
import { HEART_PATH, updateHud } from "../game/session.js";
import { draw } from "../game/renderer.js";
import { shapeLabel } from "../game/gameplay.js";
import { currentLevel, paintDailyBtn, recordActivity, recordDailyComplete, renderHome } from "./home.js";
import { CHAPTER_NAMES, isLevelUnlocked } from "./levels.js";
import { HAPTIC, completeSound, failSound, haptic, starSound } from "../audio/audio.js";

/* ===== Level Complete modal (Trophy Pop integrated) =====
   The moment the last arrow escapes, one centred modal opens:
   trophy bounce + glow (no circles, no shine sweep), kicker +
   big message at 100ms, SVG stars stagger in at 150/300/450ms
   with a tick each, stats count up 300-650ms, small blue bent
   arrows (perfect: a short confetti burst) rise and fade inside
   the modal from 400ms and are removed after. Buttons work from
   the first frame; nothing auto-advances. Closing the modal (any
   button, or loading a level) cancels every timer/particle.
   Reduced motion: no particles, no bounce, numbers shown at once.
   Sound/vibration follow the Settings toggles; the victory sound
   plays once, star ticks are separate. */
export function cancelEndEffects(){
  endTimers.forEach(clearTimeout);endTimers=[];
  if(endCountRaf){cancelAnimationFrame(endCountRaf);endCountRaf=null}
  const host=document.getElementById("endParticles");
  if(host){
    host.querySelectorAll(".end-particle").forEach(pt=>{
      if(pt.getAnimations)pt.getAnimations().forEach(a=>a.cancel());
    });
    host.innerHTML="";
  }
}
export function closeEndOverlay(){
  cancelEndEffects();
  document.getElementById("endOverlay").classList.remove("show");
}
function endLater(ms,fn){endTimers.push(setTimeout(fn,ms))}
function endParticleSvg(kind,color,size){
  const w=size.toFixed(0);
  if(kind===0) /* bent arrow, the game's own mark */
    return '<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" aria-hidden="true">'+
      '<path d="M5 20 V11 a3 3 0 0 1 3-3 h7" stroke="'+color+'" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'+
      '<path d="M13.5 2.5 L20 8 L13.5 13.5 Z" fill="'+color+'"/></svg>';
  if(kind===1) /* star */
    return '<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" aria-hidden="true">'+
      '<path d="M12 1.8l3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.7l-6.2 3.2L7 14 2 9.1l6.9-1Z" fill="'+color+'"/></svg>';
  if(kind===2) /* confetti ribbon */
    return '<svg width="'+(size*0.5).toFixed(0)+'" height="'+w+'" viewBox="0 0 12 24" aria-hidden="true">'+
      '<rect x="1" y="1" width="10" height="22" rx="3" fill="'+color+'"/></svg>';
  return '<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" aria-hidden="true">'+
    '<path d="'+HEART_PATH+'" fill="'+color+'"/></svg>';
}
function spawnEndParticles(perfect){
  if(reducedMotion)return;
  const host=document.getElementById("endParticles");
  const panel=host.parentElement;
  const W=panel.clientWidth||360,H=panel.clientHeight||520;
  const rng=mulberry32(0xCE1EB+level*131+(perfect?77:13));
  const palette=perfect
    ?[COL.blue,COL.blue,"#FFB800","#FFB800",COL.red,COL.green,COL.amber]
    :[COL.blue,COL.blue,COL.blue,"#FFB800"];
  const count=perfect?44:18;
  for(let i=0;i<count;i++){
    /* normal: mostly small blue bent arrows; perfect: full confetti */
    const kind=perfect?Math.floor(rng()*4):(rng()<0.72?0:1);
    const size=perfect?12+rng()*16:13+rng()*10;
    const color=palette[Math.floor(rng()*palette.length)];
    const span=document.createElement("span");
    span.className="end-particle";
    span.innerHTML=endParticleSvg(kind,color,size);
    span.style.left=(4+rng()*90).toFixed(1)+"%";
    span.style.bottom=(6+rng()*16).toFixed(0)+"px";
    host.appendChild(span);
    const rise=H*(0.42+rng()*0.42);
    const dx=(rng()-0.5)*Math.min(150,W*0.36);
    const rot0=(rng()-0.5)*44,rot=rot0+(rng()-0.5)*240;
    const sc=0.75+rng()*0.5;
    const at=(fx,fy,r,sc2)=>"translate("+(dx*fx).toFixed(1)+"px,"+
      (-rise*fy).toFixed(1)+"px) rotate("+r.toFixed(1)+"deg) scale("+sc2.toFixed(2)+")";
    span.animate([
      {transform:at(0,0,rot0,sc*0.55),opacity:0,offset:0},
      {transform:at(0.1,0.2,rot0+(rot-rot0)*0.16,sc),opacity:1,offset:0.12},
      {transform:at(0.62,0.74,rot0+(rot-rot0)*0.6,sc),opacity:1,offset:0.58},
      {transform:at(0.88,0.93,rot0+(rot-rot0)*0.86,sc*0.96),opacity:0.7,offset:0.84},
      {transform:at(1,1,rot,sc*0.9),opacity:0,offset:1}
    ],{duration:460+rng()*200,delay:rng()*120,
       easing:"cubic-bezier(.15,.65,.3,1)",fill:"both"});
  }
  /* particles never linger in the modal */
  endLater(900,()=>{host.innerHTML=""});
}
function endStarsSvg(stars){
  const starPath="M12 1.8l3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.7l-6.2 3.2L7 14 2 9.1l6.9-1Z";
  return [0,1,2].map(i=>
    '<svg class="'+(i<stars?"earned":"empty")+(i===1?" centre":"")+
    '" viewBox="0 0 24 24" aria-hidden="true" style="animation-delay:'+
    (150+i*150)+'ms"><path d="'+starPath+'"/></svg>').join("");
}
function paintEndStats(values){
  const nums={};
  document.querySelectorAll("#endStats .end-stat-num").forEach(el=>{
    nums[el.dataset.stat]=el;
    el.textContent=String(values[el.dataset.stat]||0);
  });
  if(reducedMotion)return;
  /* count up inside the 300-650ms stats window */
  endLater(300,()=>{
    const start=performance.now(),dur=350;
    const step=now=>{
      const t=Math.min(1,(now-start)/dur);
      const e=1-Math.pow(1-t,3);
      for(const k in nums)
        nums[k].textContent=String(Math.round((values[k]||0)*e));
      if(t<1)endCountRaf=requestAnimationFrame(step);
      else endCountRaf=null;
    };
    endCountRaf=requestAnimationFrame(step);
  });
}
const END_PLAY_ICON='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'+
  '<path d="M7 4.8v14.4c0 .9 1 1.5 1.8 1L20 13a1.2 1.2 0 0 0 0-2L8.8 3.8C8 3.3 7 3.9 7 4.8z"/></svg>';
function showEndModal(o){
  cancelEndEffects();
  endActionTaken=false;
  endNextAction=o.nextAction;
  document.getElementById("endTrophy").style.display=o.trophy?"":"none";
  document.getElementById("endKicker").textContent=o.kicker;
  document.getElementById("endTitle").textContent=o.title;
  document.getElementById("endSub").textContent=o.sub||"";
  const starsEl=document.getElementById("endStars");
  starsEl.innerHTML=endStarsSvg(o.stars);
  starsEl.setAttribute("aria-label",o.stars+" of 3 stars");
  paintEndStats(o.stats);
  const nextBtn=document.getElementById("nextBtn");
  nextBtn.innerHTML=(o.nextIcon?END_PLAY_ICON:"")+
    "<span>"+o.nextLabel+"</span>";
  const overlay=document.getElementById("endOverlay");
  overlay.classList.remove("show");
  void overlay.offsetWidth; /* restart the entrance animations */
  overlay.classList.add("show");
  try{nextBtn.focus({preventScroll:true})}catch(e){}
}
export function levelComplete(){
  if(endMode||hearts<=0||board.arrows.length)return;
  endMode="complete";
  const stars=mistakes===0&&hintsUsed===0?3:(mistakes<=1?2:1);
  const perfect=stars===3&&mistakes===0&&hintsUsed===0;
  const arrowsFreed=removedStack.flat().length;
  const shapeName=shapeLabel(board.shape);
  const wasCompleted=(starsByLevel[level]||0)>0;
  const wasCurrent=level===currentLevel();
  if(!dailyMode&&(starsByLevel[level]||0)<stars){
    starsByLevel[level]=stars;
    saveBestScore(level,stars);
  }
  if(!dailyMode&&!wasCompleted&&wasCurrent){
    /* the next first-uncompleted level just became available: when the
       player next opens Levels, its padlock opens on the grid */
    const nextCurrent=currentLevel();
    pendingUnlock={completed:level,
      unlocked:nextCurrent<=TOTAL?nextCurrent:null};
  }
  let streak=0;
  if(dailyMode){streak=recordDailyComplete();paintDailyBtn()}
  else{recordActivity();renderHome()}
  const campaignDone=!dailyMode&&level===TOTAL&&currentLevel()>TOTAL;
  const chapterFinal=!dailyMode&&level%100===0&&level<TOTAL&&
    Array.from({length:100},(_,i)=>level-i).every(n=>starsByLevel[n]>0);
  const title=campaignDone?"You Did It!":
    chapterFinal?"Chapter Complete!":
    perfect?"Perfect!":
    stars===2?"Well Done!":"Nice Work!";
  const kicker=dailyMode?"Daily Puzzle Complete":
    "Level "+level+" Complete";
  const subParts=[];
  if(shapeName)subParts.push(shapeName+" board");
  if(chapterFinal)subParts.push(
    CHAPTER_NAMES[Math.floor((level-1)/100)]+" chapter cleared");
  if(campaignDone)subParts.push("All 1000 levels cleared");
  if(dailyMode&&streak>1)subParts.push(streak+"-day streak");
  let nextAction,nextLabel;
  if(campaignDone){
    nextAction={type:"levels"};nextLabel="View Levels";
  }else if(dailyMode){
    if(currentLevel()>TOTAL){nextAction={type:"levels"};nextLabel="View Levels"}
    else{
      const target=Math.min(currentLevel(),TOTAL);
      nextAction={type:"level",target};nextLabel="Play Level "+target;
    }
  }else{
    let target=level+1;
    /* replaying an old completed level: Next must not step into a
       locked level, so fall back to the current level */
    if(!isLevelUnlocked(target))target=Math.min(currentLevel(),TOTAL);
    nextAction={type:"level",target};nextLabel="Play Level "+target;
  }
  animating=false;animKind=null;updateHud();draw();
  showEndModal({trophy:true,kicker,title,sub:subParts.join(" \u00b7 "),
    stars,stats:{arrows:arrowsFreed,hearts,mistakes,hints:hintsUsed},
    nextAction,nextLabel,nextIcon:true});
  completeSound(0); /* victory sound once; star ticks land with stars */
  haptic(HAPTIC.complete,3);
  for(let i=0;i<stars;i++)
    endLater(150+i*150,()=>{starSound(i);haptic(HAPTIC.star,3)});
  endLater(400,()=>spawnEndParticles(perfect));
}
export function levelFailed(){
  endMode="failed";
  animating=false;animKind=null;updateHud();
  const shapeName=shapeLabel(board.shape);
  showEndModal({trophy:false,
    kicker:dailyMode?"Daily Puzzle":"Level "+level,
    title:"Out of Hearts",
    sub:shapeName?shapeName+" board \u00b7 the blockers win this round":
      "The blockers win this round",
    stars:0,
    stats:{arrows:removedStack.flat().length,hearts:0,
      mistakes,hints:hintsUsed},
    nextAction:{type:"retry"},nextLabel:"Try Again",nextIcon:false});
  failSound();haptic(HAPTIC.fail,3);
}

