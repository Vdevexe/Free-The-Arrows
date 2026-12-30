/* src/ui/celebration.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { mulberry32 } from "../utils/rng.js";
import { TOTAL, store } from "../state/persistence.js";
import { animKind, animToken, animating, board, celebrateFinish, celebrateTimers, dailyMode, endMode, hearts, hintsUsed, level, mistakes, pendingUnlock, removedStack } from "../state/game-state.js";
import { COL, reducedMotion, starsByLevel } from "./themes.js";
import { HEART_PATH, heartSvg, updateHud } from "../game/session.js";
import { draw, px } from "../game/renderer.js";
import { shapeLabel, starsHtml } from "../game/gameplay.js";
import { currentLevel, paintDailyBtn, recordActivity, recordDailyComplete, renderHome } from "./home.js";
import { HAPTIC, completeSound, failSound, haptic, starSound } from "../audio/audio.js";

/* ===== Trophy Pop celebration =====
   Called only after the last arrow has finished escaping, so the pop
   lands on the emptied board: the trophy bounces in at centre with a
   soft golden glow (no shine sweep, no ring/circle animation),
   confetti cannons fire from the bottom-left and bottom-right —
   stars, arrows and shapes shoot upward, decelerate, fade smoothly
   near the top and never fall back down — hearts remaining pop,
   stars stamp one by one (haptic tick + star sound each, haptics
   independent of the mute toggle), title + subtitle, then the
   Next/Replay sheet rises with a pulsing Next. ~2.6s total, tap
   anywhere to skip to the sheet. Reduced motion: fade only. */
export function cancelCelebration(){
  celebrateTimers.forEach(clearTimeout);celebrateTimers=[];
  celebrateFinish=null;
  const el=document.getElementById("celebrate");
  if(el){el.classList.remove("show","go","leaving","rm");
    document.getElementById("ceParticles").innerHTML=""}
}
export function ceParticle(kind,color,size){
  const w=size.toFixed(0);
  if(kind===0) /* star */
    return '<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" aria-hidden="true">'+
      '<path d="M12 1.8l3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.7l-6.2 3.2L7 14 2 9.1l6.9-1Z" fill="'+color+'"/></svg>';
  if(kind===1) /* arrow, pointing up */
    return '<svg width="'+(size*0.72).toFixed(0)+'" height="'+w+'" viewBox="0 0 21 34" fill="none" aria-hidden="true">'+
      '<path d="M10.5 31 V10" stroke="'+color+'" stroke-width="5" stroke-linecap="round"/>'+
      '<path d="M2 12 L10.5 1.5 L19 12 Z" fill="'+color+'"/></svg>';
  if(kind===2) /* confetti ribbon */
    return '<svg width="'+(size*0.5).toFixed(0)+'" height="'+w+'" viewBox="0 0 12 24" aria-hidden="true">'+
      '<rect x="1" y="1" width="10" height="22" rx="3" fill="'+color+'"/></svg>';
  /* heart */
  return '<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" aria-hidden="true">'+
    '<path d="'+HEART_PATH+'" fill="'+color+'"/></svg>';
}
export function runCelebration(info,token,onDone){
  const el=document.getElementById("celebrate");
  const heartsEl=document.getElementById("ceHearts");
  const starsEl=document.getElementById("ceStars");
  const titleEl=document.getElementById("ceTitle");
  document.getElementById("ceTitleText").textContent=info.title;
  document.getElementById("ceSub").textContent=info.subtitle;
  el.setAttribute("aria-label",info.title+". "+info.subtitle);
  heartsEl.innerHTML=[0,1,2].map(i=>heartSvg(i<info.hearts)).join("");
  starsEl.innerHTML=[0,1,2].map(i=>
    '<span class="'+(i<info.stars?"":"empty")+'">\u2605</span>').join("");
  titleEl.classList.remove("in");
  document.getElementById("ceSub").classList.remove("in");
  document.getElementById("ceParticles").innerHTML="";
  el.classList.remove("leaving","go","rm");
  el.classList.toggle("rm",reducedMotion);
  el.classList.add("show");
  let finished=false;
  function finish(){
    if(finished||token!==animToken)return;
    finished=true;
    celebrateTimers.forEach(clearTimeout);celebrateTimers=[];
    celebrateFinish=null;
    /* tap-to-skip stops everything: no later hearts/stars/sounds */
    document.querySelectorAll("#ceParticles .ce-particle").forEach(p=>{
      if(p.getAnimations)p.getAnimations().forEach(a=>a.cancel());
    });
    el.classList.add("leaving");
    setTimeout(()=>{
      if(token!==animToken)return;
      el.classList.remove("show","go","leaving","rm");
      document.getElementById("ceParticles").innerHTML="";
    },reducedMotion?0:300);
    onDone();
  }
  celebrateFinish=finish;
  const later=(ms,fn)=>celebrateTimers.push(setTimeout(()=>{
    if(!finished&&token===animToken)fn();
  },ms));
  if(reducedMotion){
    /* fade only: trophy + summary appear together, sheet follows */
    completeSound(0);
    later(850,finish);
    return;
  }
  /* restart the trophy bounce / glow from a clean state */
  void el.offsetWidth;
  el.classList.add("go");
  completeSound(0); /* soft fanfare under the pop; stars sound later */
  haptic(HAPTIC.complete,3);
  /* confetti cannons: two waves from each bottom corner. Every
     keyframe's Y is higher than the one before and the easing
     decelerates, so particles rise, slow near the top, fade out
     and disappear — they never come back down. */
  const rng=mulberry32(0xCE1EB+level*131+info.arrowsFreed*17);
  const host=document.getElementById("ceParticles");
  const appH=el.clientHeight||640;
  const palette=[COL.blue,COL.blue,COL.yellow,COL.yellow,COL.red,
    COL.ink,COL.green,COL.amber];
  for(const side of[-1,1]){ /* -1 bottom-left, +1 bottom-right */
    for(let wave=0;wave<2;wave++){
      const count=wave?16:30;
      for(let i=0;i<count;i++){
        const kind=Math.floor(rng()*4);
        const size=13+rng()*17;
        const color=palette[Math.floor(rng()*palette.length)];
        const span=document.createElement("span");
        span.className="ce-particle";
        span.innerHTML=ceParticle(kind,color,size);
        const inset=(8+rng()*30).toFixed(0)+"px";
        if(side<0)span.style.left=inset;else span.style.right=inset;
        span.style.bottom=(10+rng()*14).toFixed(0)+"px";
        host.appendChild(span);
        const rise=appH*(wave?0.46+rng()*0.26:0.62+rng()*0.30);
        const dx=-side*(24+rng()*158)+(rng()-0.5)*36; /* drift inward */
        const rot0=(rng()-0.5)*50,rot=rot0+(rng()-0.5)*300;
        const sc=0.75+rng()*0.5;
        const at=(fx,fy,r,s)=>"translate("+(dx*fx).toFixed(1)+"px,"+
          (-rise*fy).toFixed(1)+"px) rotate("+r.toFixed(1)+"deg) scale("+s.toFixed(2)+")";
        span.animate([
          {transform:at(0,0,rot0,sc*0.55),opacity:0,offset:0},
          {transform:at(0.08,0.17,rot0+(rot-rot0)*0.14,sc),opacity:1,offset:0.09},
          {transform:at(0.60,0.72,rot0+(rot-rot0)*0.58,sc),opacity:1,offset:0.55},
          {transform:at(0.88,0.93,rot0+(rot-rot0)*0.86,sc*0.96),opacity:0.72,offset:0.82},
          {transform:at(1,1,rot,sc*0.9),opacity:0,offset:1}
        ],{duration:(wave?1150:1380)+rng()*460,
           delay:wave*300+70+rng()*190,
           easing:"cubic-bezier(.15,.65,.3,1)",fill:"both"});
      }
    }
  }
  /* hearts remaining pop in */
  for(let i=0;i<3;i++)
    later(680+i*120,()=>heartsEl.children[i].classList.add("in"));
  /* stars stamp one by one, each with its own tick + sound */
  for(let i=0;i<3;i++){
    later(1080+i*250,()=>{
      const star=starsEl.children[i];
      if(i<info.stars){
        star.classList.add("stamp");
        starSound(i);
        haptic(HAPTIC.star,3);
      }else star.classList.add("fadein");
    });
  }
  later(1880,()=>titleEl.classList.add("in"));
  later(2070,()=>document.getElementById("ceSub").classList.add("in"));
  later(2600,finish);
}
export function levelComplete(){
  endMode="complete";
  const stars=mistakes===0&&hintsUsed===0?3:(mistakes<=1?2:1);
  const arrowsFreed=removedStack.flat().length;
  const shapeName=shapeLabel(board.shape);
  const wasCompleted=(starsByLevel[level]||0)>0;
  const wasCurrent=level===currentLevel();
  if((starsByLevel[level]||0)<stars){
    starsByLevel[level]=stars;
    store.set("fta_stars",JSON.stringify(starsByLevel));
  }
  if(!wasCompleted&&wasCurrent){
    /* the next first-uncompleted level just became available: when the
       player next opens Levels, its padlock opens on the grid */
    const nextCurrent=currentLevel();
    pendingUnlock={completed:level,
      unlocked:nextCurrent<=TOTAL?nextCurrent:null};
  }
  const title=dailyMode?"Daily Complete":"Level Complete";
  document.getElementById("endTitle").textContent=title;
  /* stars already stamped in the celebration; sheet shows them still */
  document.getElementById("endStars").innerHTML=starsHtml(stars,true);
  const freedText=arrowsFreed+(arrowsFreed===1?" arrow":" arrows")+" freed";
  const heartsText=hearts+(hearts===1?" heart":" hearts")+" kept";
  let subtitle,endText;
  if(!dailyMode){recordActivity();renderHome()}
  if(dailyMode){
    const streak=recordDailyComplete();
    subtitle=(shapeName?shapeName+" cleared \u00b7 ":"")+
      freedText+" \u00b7 "+heartsText+
      (streak>1?" \u00b7 "+streak+"-day streak":"");
    endText=subtitle+" \u00b7 Mistakes: "+mistakes;
    paintDailyBtn();
  }else if(level>=TOTAL){
    subtitle=(shapeName?shapeName+" cleared \u00b7 ":"")+
      freedText+" \u00b7 "+heartsText;
    endText="You finished all 1000 levels. Nicely done! \u00b7 "+subtitle;
  }else{
    subtitle=(shapeName?shapeName+" cleared \u00b7 ":"Level "+level+" \u00b7 ")+
      freedText+" \u00b7 "+heartsText;
    endText=subtitle+" \u00b7 Mistakes: "+mistakes+" \u00b7 Hints: "+hintsUsed;
  }
  document.getElementById("endText").textContent=endText;
  const nextBtn=document.getElementById("nextBtn");
  nextBtn.textContent=dailyMode?"Play":
    level>=TOTAL?"Play Again":"Next Level";
  nextBtn.classList.add("pulse");
  /* the last arrow is already gone: pop the celebration, then the
     hearts / level / Next sheet rises as before */
  animating=true;animKind="complete";updateHud();draw();
  const token=animToken;
  runCelebration({title,subtitle,stars,hearts,arrowsFreed},token,()=>{
    animating=false;animKind=null;
    document.getElementById("endOverlay").classList.add("show");
    updateHud();
  });
}
export function levelFailed(){
  endMode="failed";
  document.getElementById("endTitle").textContent="Out of Hearts";
  document.getElementById("endStars").innerHTML=starsHtml(0);
  document.getElementById("nextBtn").classList.remove("pulse");
  document.getElementById("endText").textContent=
    "Mistakes: "+mistakes+" \u00b7 Hints: "+hintsUsed;
  document.getElementById("nextBtn").textContent="Try Again";
  document.getElementById("endOverlay").classList.add("show");
  failSound();haptic(HAPTIC.fail,3);
}
