/* src/ui/levels.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { key } from "../game/solver.js";
import { shapeForLevel } from "../game/level-data.js";
import { TOTAL } from "../state/persistence.js";
import { isCompletedIn, isUnlockedIn } from "../state/progression.js";
import { animating, endActionTaken, level, pendingUnlock } from "../state/game-state.js";
import { reducedMotion, starsByLevel } from "./themes.js";
import { loadLevel } from "../game/session.js";
import { completedCount, currentLevel } from "./home.js";
import { haptic } from "../audio/audio.js";
import { closeEndOverlay } from "./celebration.js";

/* ================= levels screen =================
   4 x 3 grid, one 12-level page at a time, pagination bounded by the
   100-level chapters. States come from real saved progress:
   completed (light blue, earned stars, replayable), current = first
   uncompleted (solid blue, pulsing), locked = everything beyond the
   current level that was never completed (grey, padlock, toast).
   Levels completed back when everything was unlocked stay completed
   and replayable; the current level is simply the first gap. */
export const CHAPTER_NAMES=["First Steps","Finding the Way","The Tangle","Hard Going",
  "Deep Maze","Expert","Master","Grandmaster","Nightmare","Final Ascent"];
export const LEVELS_PER_PAGE=12;
export let levelsPageStart=1;
export function isLevelCompleted(n){return isCompletedIn(starsByLevel,n)}
export function isLevelUnlocked(n){return isUnlockedIn(starsByLevel,n,TOTAL)}
export function lockedMessage(){
  return "Complete Level "+Math.min(currentLevel(),TOTAL)+
    " to unlock this level.";
}
export let toastTimer=null;
export function showToast(msg){
  const t=document.getElementById("toast");
  t.textContent=msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.classList.remove("show"),2600);
}
export function pageStartForLevel(n){
  const chapterStart=Math.floor((n-1)/100)*100+1;
  return chapterStart+
    Math.floor((n-chapterStart)/LEVELS_PER_PAGE)*LEVELS_PER_PAGE;
}
export function levelStarSvg(filled,delay){
  return '<svg class="'+(filled?"filled":"empty")+'"'+
    (delay!=null?' style="animation-delay:'+delay+'ms"':"")+
    ' viewBox="0 0 24 24" aria-hidden="true"><path class="'+
    (filled?"star-filled":"star-empty")+
    '" stroke-width="1.8" stroke-linejoin="round" '+
    'd="M12 3.2l2.7 5.5 6 .9-4.4 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.3 9.6l6-.9z"/></svg>';
}
export function levelLockSvg(){
  return '<span class="lvl-lock" aria-hidden="true">'+
    '<svg viewBox="0 0 24 24">'+
    '<path class="lock-shackle" d="M7.5 10.8V8a4.5 4.5 0 0 1 9 0v2.8"/>'+
    '<rect class="lock-body" x="5" y="10.5" width="14" height="10" rx="2.6"/>'+
    '<circle class="lock-key" cx="12" cy="14.8" r="1.7"/>'+
    '<rect class="lock-key" x="11.2" y="14.8" width="1.6" height="3.2" rx=".8"/>'+
    '</svg></span>';
}
export function buildChapterOptions(){
  const sel=document.getElementById("chapterSelect");
  sel.innerHTML="";
  for(let i=0;i<CHAPTER_NAMES.length;i++){
    const o=document.createElement("option");
    o.value=String(i*100+1);
    o.textContent=CHAPTER_NAMES[i];
    sel.appendChild(o);
  }
}
export function closeLevelsAndPlay(n){
  document.getElementById("levelsOverlay").classList.remove("show");
  document.getElementById("homeOverlay").classList.remove("show");
  document.getElementById("endOverlay").classList.remove("show");
  loadLevel(n);
}
export function renderLevelsPage(animate){
  const grid=document.getElementById("levelGrid");
  grid.innerHTML="";
  const cur=currentLevel();
  const start=levelsPageStart;
  const chapterStart=Math.floor((start-1)/100)*100+1;
  const end=Math.min(Math.min(TOTAL,chapterStart+99),
    start+LEVELS_PER_PAGE-1);
  let unlockBtn=null;
  for(let n=start;n<=end;n++){
    const stars=starsByLevel[n]||0;
    const done=stars>0,isCurrent=n===cur,locked=!done&&!isCurrent;
    const justUnlocked=!!animate&&animate.unlocked===n;
    const starsAnim=!!animate&&animate.completed===n;
    const shp=shapeForLevel(n);
    const b=document.createElement("button");
    b.className="lvl"+(done?" done":isCurrent&&!justUnlocked?" current":" locked")+
      (shp?" shape":"")+(starsAnim?" stars-anim":"")+
      (justUnlocked?" unlocking":"");
    b.dataset.level=String(n);
    let inner='<span class="lvl-num">'+n+"</span>";
    if(done){
      inner+='<span class="lvl-stars" aria-hidden="true">';
      for(let i=0;i<3;i++)
        inner+=levelStarSvg(i<stars,starsAnim&&i<stars?150+i*170:null);
      inner+="</span>";
    }else if(locked||justUnlocked)inner+=levelLockSvg();
    b.innerHTML=inner;
    b.setAttribute("aria-label","Level "+n+
      (shp?", "+shp+" shape":"")+
      (done?", completed, "+stars+" of 3 stars. Replay level "+n
        :isCurrent?", current level. Play level "+n
        :", locked. "+lockedMessage()));
    if(isCurrent)b.setAttribute("aria-current","true");
    b.onclick=()=>{
      if(animating)return;
      if(!isLevelUnlocked(n)){
        showToast(lockedMessage());
        b.classList.remove("shake");void b.offsetWidth;
        b.classList.add("shake");
        return;
      }
      closeLevelsAndPlay(n);
    };
    if(justUnlocked)unlockBtn=b;
    grid.appendChild(b);
  }
  document.getElementById("levelsRange").textContent=start+"\u2013"+end;
  document.getElementById("levelsPrevBtn").disabled=start<=1;
  document.getElementById("levelsNextBtn").disabled=end>=TOTAL;
  document.getElementById("chapterSelect").value=String(chapterStart);
  const doneCount=completedCount();
  const playLabel=cur>TOTAL?"Replay Level "+TOTAL
    :doneCount>0?"Continue Level "+cur:"Play Level 1";
  document.getElementById("levelsPlayLabel").textContent=playLabel;
  document.getElementById("levelsPlayBtn")
    .setAttribute("aria-label",playLabel);
  if(animate&&unlockBtn){
    const pageAtStart=levelsPageStart;
    setTimeout(()=>{
      const ov=document.getElementById("levelsOverlay");
      if(!ov.classList.contains("show")||levelsPageStart!==pageAtStart)return;
      unlockBtn.classList.add("unlock-open");
      haptic([12,40,18],3);
      setTimeout(()=>{
        if(ov.classList.contains("show")&&levelsPageStart===pageAtStart)
          renderLevelsPage(null); /* settle into the normal current cell */
      },reducedMotion?80:1000);
    },reducedMotion?40:420);
  }
}
export function showLevels(focusLevel){
  if(animating)return; /* never open Levels mid-animation */
  if(!document.getElementById("chapterSelect").options.length)
    buildChapterOptions();
  let animate=null;
  if(pendingUnlock){
    animate=pendingUnlock;pendingUnlock=null;
    levelsPageStart=pageStartForLevel(animate.unlocked||animate.completed);
  }else{
    levelsPageStart=pageStartForLevel(
      focusLevel||Math.min(currentLevel(),TOTAL));
  }
  renderLevelsPage(animate);
  document.getElementById("levelsOverlay").classList.add("show");
}
document.getElementById("chapterSelect").onchange=e=>{
  levelsPageStart=+e.target.value;
  renderLevelsPage(null);
};
document.getElementById("levelsPrevBtn").onclick=()=>{
  if(levelsPageStart>1){
    levelsPageStart=pageStartForLevel(levelsPageStart-1);
    renderLevelsPage(null);
  }
};
document.getElementById("levelsNextBtn").onclick=()=>{
  const chapterStart=Math.floor((levelsPageStart-1)/100)*100+1;
  const end=Math.min(Math.min(TOTAL,chapterStart+99),
    levelsPageStart+LEVELS_PER_PAGE-1);
  if(end<TOTAL){
    levelsPageStart=pageStartForLevel(end+1);
    renderLevelsPage(null);
  }
};
document.getElementById("levelsSearchBtn").onclick=()=>{
  const row=document.getElementById("levelsSearchRow");
  const open=row.classList.toggle("open");
  document.getElementById("levelsSearchBtn")
    .setAttribute("aria-expanded",String(open));
  if(open){
    const input=document.getElementById("levelJumpInput");
    input.focus();input.select();
  }
};
export function jumpToLevel(){
  const input=document.getElementById("levelJumpInput");
  const n=parseInt(input.value,10);
  if(!(n>=1&&n<=TOTAL)){
    showToast("Enter a level from 1 to "+TOTAL+".");
    input.focus();input.select();return;
  }
  if(!isLevelUnlocked(n)){
    /* search shows the locked level, it never bypasses the lock */
    levelsPageStart=pageStartForLevel(n);
    renderLevelsPage(null);
    showToast(lockedMessage());
    const cell=document.querySelector(
      '#levelGrid .lvl[data-level="'+n+'"]');
    if(cell){cell.classList.remove("shake");void cell.offsetWidth;
      cell.classList.add("shake");}
    return;
  }
  closeLevelsAndPlay(n);
}
document.getElementById("levelJumpBtn").onclick=jumpToLevel;
document.getElementById("levelJumpInput").addEventListener("keydown",e=>{
  if(e.key==="Enter")jumpToLevel();
});
document.getElementById("levelsPlayBtn").onclick=()=>{
  if(animating)return;
  closeLevelsAndPlay(Math.min(currentLevel(),TOTAL));
};
document.getElementById("menuBtn").onclick=()=>showLevels(level);
document.getElementById("homeLevelsBtn").onclick=()=>showLevels();
document.getElementById("endLevelsBtn").onclick=()=>{
  if(animating||endActionTaken)return;
  endActionTaken=true;closeEndOverlay();showLevels();
};
document.getElementById("levelsCloseBtn").onclick=()=>
  document.getElementById("levelsOverlay").classList.remove("show");
document.getElementById("levelsOverlay").addEventListener("pointerdown",e=>{
  if(e.target.id==="levelsOverlay")
    document.getElementById("levelsOverlay").classList.remove("show");
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&
     document.getElementById("levelsOverlay").classList.contains("show"))
    document.getElementById("levelsOverlay").classList.remove("show");
});
