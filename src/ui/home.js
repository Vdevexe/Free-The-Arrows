/* src/ui/home.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { key } from "../game/solver.js";
import { TOTAL, store, mergeRatings, loadStars, profileCurrent } from "../state/persistence.js";
import { completedCountIn, currentLevelIn } from "../state/progression.js";
import { dailyLevelForDate, dailyStatus, dateKey, effectiveStreak, recordActivityIn } from "../state/streak.js";
import { animating, board, dailyKey, dailyMode, endActionTaken, endMode, endNextAction, hearts, level } from "../state/game-state.js";
import { reducedMotion, starsByLevel } from "./themes.js";
import { loadLevel, syncDailyAttempt } from "../game/session.js";
import { resize } from "../game/renderer.js";
import { isLevelUnlocked, lockedMessage, showToast, renderLevelsPage } from "./levels.js";
import { hasMusic, HAPTIC, escapeSound, haptic, music, musicOn, playSfx, sfxOn, stopMusic, tone, unlockAudio } from "../audio/audio.js";
import { paintSettings } from "./settings.js";
import { closeEndOverlay } from "./celebration.js";

/* ================= daily puzzle + streak + home screen =================
   One dense board per day, same for everyone (date-seeded pick from
   the frozen levels). Streak: completing a regular level OR the
   Daily Puzzle counts as that local calendar day's activity, once
   per day; consecutive days +1, a missed day resets the active
   streak, the longest streak is kept. Persisted in fta_daily,
   backward compatible with the old {last,streak,total} shape
   (last/total still track Daily Puzzle completions; the old daily
   streak seeds the activity streak, with only its last day known —
   no history is invented). */
export function loadDailyState(){
  let raw={};
  try{raw=JSON.parse(store.get("fta_daily","{}"))||{}}catch(e){raw={}}
  const days=Array.isArray(raw.days)
    ?raw.days.filter(k=>typeof k==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(k)):[];
  const legacyLast=typeof raw.last==="string"?raw.last:null;
  const legacyStreak=Number.isInteger(raw.streak)&&raw.streak>=0?raw.streak:0;
  const st={
    last:legacyLast,
    total:Number.isInteger(raw.total)&&raw.total>=0?raw.total:0,
    actLast:typeof raw.actLast==="string"?raw.actLast:legacyLast,
    actStreak:Number.isInteger(raw.actStreak)&&raw.actStreak>=0?raw.actStreak:legacyStreak,
    longest:Number.isInteger(raw.longest)?raw.longest:legacyStreak,
    days:days.length?days:(legacyLast?[legacyLast]:[]),
    dailyStarted:typeof raw.dailyStarted==="string"?raw.dailyStarted:null
  };
  st.longest=Math.max(st.longest,st.actStreak);
  return st;
}
export function saveDailyState(st){
  if(!profileCurrent())return;
  st.days=Array.from(new Set(st.days)).sort().slice(-90);
  store.set("fta_daily",JSON.stringify({
    last:st.last,streak:st.actStreak,total:st.total,
    actLast:st.actLast,actStreak:st.actStreak,longest:st.longest,
    days:st.days,dailyStarted:st.dailyStarted}));
}
/* record today's qualifying completion; returns the active streak */
export function recordActivity(){
  const st=loadDailyState();
  const streak=recordActivityIn(st);
  saveDailyState(st);
  return streak;
}
export function recordDailyComplete(){
  const st=loadDailyState();
  if(!st.last||st.last<dailyKey){st.total+=1;st.last=dailyKey}
  if(st.dailyStarted===dailyKey)st.dailyStarted=null;
  if(dailyKey===dateKey(new Date()))store.remove("fta_attempt");
  const streak=recordActivityIn(st);
  saveDailyState(st);
  return streak;
}
/* streak still alive if the last activity was today or yesterday */
export function homeState(){
  const done=completedCount(),cur=currentLevel();
  const st=loadDailyState();
  return {returning:done>0,completed:done,current:Math.min(cur,TOTAL),
    allComplete:cur>TOTAL,streak:effectiveStreak(st),longest:st.longest,
    daily:dailyStatus(st)};
}
export function startFromHome(n,opts){
  if(animating)return;
  const ov=document.getElementById("homeOverlay");
  if(ov.classList.contains("leaving"))return;
  const go=()=>{ov.classList.remove("show","leaving");loadLevel(n,opts)};
  if(reducedMotion)go();
  else{ov.classList.add("leaving");setTimeout(go,190)}
}
export function renderLevelProgress(cur,allComplete){
  const wrap=document.getElementById("levelProgress");
  wrap.innerHTML="";
  const start=Math.max(1,Math.min(cur-2,TOTAL-4));
  for(let i=0;i<5;i++){
    const n=start+i;
    if(i>0){
      const line=document.createElement("span");
      line.className="node-line"+((starsByLevel[n-1]||0)>0?" done":"");
      line.setAttribute("aria-hidden","true");
      wrap.appendChild(line);
    }
    const b=document.createElement("button");
    const isCurrent=n===cur&&!allComplete||allComplete&&n===TOTAL;
    const isDone=(starsByLevel[n]||0)>0;
    const isLocked=!isDone&&!isCurrent;
    b.className="node"+(isCurrent?" current":isDone?" done":" locked")+
      (String(n).length>=4?" long":"");
    b.innerHTML=(isCurrent
      ?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V6M6 11l6-6 6 6"/></svg>'
      :"")+"<span>"+n+"</span>";
    b.setAttribute("aria-label","Level "+n+
      (isCurrent?", current level. Play level "+n
        :isDone?", completed. Play level "+n
        :", locked. "+lockedMessage()));
    if(isCurrent)b.setAttribute("aria-current","true");
    b.onclick=()=>{
      if(isLocked){showToast(lockedMessage());return}
      startFromHome(n);
    };
    wrap.appendChild(b);
  }
  wrap.setAttribute("aria-label",
    "Level progress, current level "+cur+" of "+TOTAL);
}
export function renderWeeklyTracker(st){
  const wrap=document.getElementById("weeklyTracker");
  const now=new Date(),today=dateKey(now);
  const monday=new Date(now.getFullYear(),now.getMonth(),
    now.getDate()-((now.getDay()+6)%7));
  const letters=["M","T","W","T","F","S","S"];
  const done=new Set(st.days);
  if(st.actLast)done.add(st.actLast);
  wrap.innerHTML=letters.map((letter,i)=>{
    const d=new Date(monday.getFullYear(),monday.getMonth(),monday.getDate()+i);
    const k=dateKey(d);
    return '<span class="w-day'+(done.has(k)?" done":"")+
      (k===today?" today":"")+'"><span class="w-letter">'+letter+
      '</span><span class="w-dot"><svg viewBox="0 0 24 24" fill="none" '+
      'stroke="currentColor" stroke-width="3.2" stroke-linecap="round" '+
      'stroke-linejoin="round"><path d="M4.5 12.5l5 5L19.5 7"/></svg></span></span>';
  }).join("");
}
export function renderHome(){
  const hs=homeState(),st=loadDailyState();
  const ov=document.getElementById("homeOverlay");
  ov.classList.toggle("is-returning",hs.returning);
  ov.classList.toggle("is-new",!hs.returning);
  /* streak indicator (real value only) */
  const streakEl=document.getElementById("streakIndicator");
  const streakText=document.getElementById("streakText");
  if(hs.streak>0){
    streakEl.classList.remove("none");
    streakText.textContent=hs.streak+" day streak";
    streakEl.setAttribute("aria-label",hs.streak+" day streak");
  }else{
    streakEl.classList.add("none");
    streakText.textContent="Start a streak";
    streakEl.setAttribute("aria-label","No active streak. Complete a level today to start one.");
  }
  /* play / continue */
  document.getElementById("playLabel").textContent=hs.allComplete
    ?"Replay Level "+TOTAL
    :(hs.returning?"Continue Level "+hs.current:"Play Level 1");
  renderLevelProgress(hs.current,hs.allComplete);
  /* daily card / banner status */
  const statusText=hs.daily==="completed"?"Completed today"
    :hs.daily==="in-progress"?"Continue today's puzzle":"Ready to play";
  document.getElementById("dailyStatus").textContent=statusText;
  document.getElementById("dailyPlayLabel").textContent=
    hs.daily==="completed"?"Play again"
    :hs.daily==="in-progress"?"Continue":"Play daily";
  const dailyBtn=document.getElementById("dailyBtn");
  dailyBtn.classList.toggle("completed",hs.daily==="completed");
  dailyBtn.setAttribute("aria-label","Daily Puzzle, "+statusText.toLowerCase());
  renderWeeklyTracker(st);
  /* touch vs mouse wording for the preview caption */
  const coarse=window.matchMedia&&
    window.matchMedia("(pointer: coarse)").matches;
  document.getElementById("previewCaption").textContent=
    (coarse?"Tap":"Click")+" the blue arrow to free it.";
}
export function paintDailyBtn(){renderHome()}
document.getElementById("dailyBtn").onclick=()=>{
  startFromHome(dailyLevelForDate(new Date()),{daily:true,resume:true});
};
renderHome();

// A reload of #daily starts a puzzle, so remove game routes on both
// sides of a reset. Preserve the deployment path and query string.
export function clearGameRoute(){
  if(location.hash==="#daily"||location.hash.startsWith("#level=")){
    history.replaceState(history.state,"",location.pathname+location.search);
  }
}
function syncProfile(){
  if(!profileCurrent()){
    // Drop the stale in-memory profile after another tab resets.
    clearGameRoute();
    location.reload();
    return;
  }
  syncDailyAttempt();
  starsByLevel=mergeRatings(starsByLevel,loadStars());
  if(document.getElementById("homeOverlay").classList.contains("show"))renderHome();
  if(document.getElementById("levelsOverlay").classList.contains("show"))renderLevelsPage(null);
}
window.addEventListener("storage",e=>{
  if(e.key==="fta_attempt")syncDailyAttempt();
  if(["fta_stars","fta_generation","fta_daily"].includes(e.key))syncProfile();
});
let dayTimer;
function scheduleMidnight(){
  const now=new Date(),next=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
  clearTimeout(dayTimer);
  dayTimer=setTimeout(()=>{syncProfile();scheduleMidnight()},next-now+50);
}
if(typeof document.hidden==="boolean")scheduleMidnight();
document.addEventListener("visibilitychange",()=>{
  if(!document.hidden){syncProfile();scheduleMidnight()}
});

/* ---- interactive preview: tap the blue arrow, it escapes, the
   demo resets itself. Never touches progress, hearts or hints. ---- */
(function initPreview(){
  const board=document.getElementById("previewBoard");
  const dots=document.getElementById("previewDots");
  let dotsHtml="";
  for(let x=17;x<340;x+=34)for(let y=17;y<300;y+=34)
    dotsHtml+='<circle cx="'+x+'" cy="'+y+'" r="2.6"/>';
  dots.innerHTML=dotsHtml;
  let busy=false;
  const BUMP={right:["9px","0px"],left:["-9px","0px"],up:["0px","-9px"]};
  function freeBlue(){
    if(busy||board.classList.contains("escaped"))return;
    busy=true;
    board.classList.add("escaped");
    haptic(HAPTIC.escape,2);
    escapeSound();
    setTimeout(()=>{
      board.classList.add("resetting");
      board.classList.remove("escaped");
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        board.classList.remove("resetting");busy=false;
      }));
    },reducedMotion?900:1650);
  }
  function bumpArrow(g){
    if(busy)return;
    const v=BUMP[g.dataset.dir]||["0px","-9px"];
    g.style.setProperty("--bx",v[0]);g.style.setProperty("--by",v[1]);
    g.classList.remove("bump");void g.getBBox;g.classList.add("bump");
    haptic(HAPTIC.bump,2);
    if(!playSfx("bump",0.16))tone(196,147,0.1,"triangle",0.025,0);
    setTimeout(()=>g.classList.remove("bump"),460);
  }
  board.querySelectorAll(".p-arrow").forEach(g=>{
    const act=()=>{g.id==="previewBlue"?freeBlue():bumpArrow(g)};
    g.addEventListener("click",act);
    g.addEventListener("keydown",e=>{
      if(e.key==="Enter"||e.key===" "){e.preventDefault();act()}
    });
  });
})();

/* ---- how to play sheet ---- */
export let howReturnFocus=null;
export function openHow(){
  howReturnFocus=document.activeElement;
  document.getElementById("howOverlay").classList.add("show");
  document.getElementById("howGotItBtn").focus();
}
export function closeHow(){
  document.getElementById("howOverlay").classList.remove("show");
  if(howReturnFocus&&howReturnFocus.focus)howReturnFocus.focus();
}
document.getElementById("homeHowBtn").onclick=openHow;
document.getElementById("howGotItBtn").onclick=closeHow;
document.getElementById("howCloseBtn").onclick=closeHow;
document.getElementById("howOverlay").addEventListener("pointerdown",e=>{
  if(e.target.id==="howOverlay")closeHow();
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&
     document.getElementById("howOverlay").classList.contains("show"))
    closeHow();
});

/* ---- desktop header sound toggle (music + effects together;
   the Settings screen still controls each one separately) ---- */
export function paintSoundToggle(){
  const on=musicOn||sfxOn;
  const btn=document.getElementById("homeSoundBtn");
  btn.setAttribute("aria-pressed",String(on));
  btn.setAttribute("aria-label",on?"Sound on":"Sound off");
  document.getElementById("soundWaves").style.opacity=on?"1":"0.25";
}
document.getElementById("homeSoundBtn").onclick=()=>{
  const on=!(musicOn||sfxOn);
  musicOn=hasMusic&&on;sfxOn=on;
  if(hasMusic)store.set("fta_music",on?"on":"off");
  store.set("fta_sfx",on?"on":"off");
  if(on)unlockAudio();else stopMusic();
  paintSettings();paintSoundToggle();
};
document.getElementById("playBtn").onclick=()=>{
  const cur=currentLevel();
  startFromHome(cur>TOTAL?TOTAL:cur);
};
document.getElementById("nextBtn").onclick=()=>{
  if(animating||endActionTaken)return;
  const a=endNextAction;
  // Opening the picker is reversible. Only choosing a level dismisses results.
  if(a&&a.type==="levels"){showLevels();return}
  endActionTaken=true;closeEndOverlay();
  if(a&&a.type==="level")loadLevel(a.target);
  else loadLevel(level,{daily:dailyMode,resume:dailyMode}); /* Try Again */
};
document.getElementById("replayBtn").onclick=()=>{
  if(animating||endActionTaken)return;
  endActionTaken=true;closeEndOverlay();
  loadLevel(level,{daily:dailyMode,resume:dailyMode});
};
window.addEventListener("resize",resize);

export function completedCount(){return completedCountIn(starsByLevel)}
export function currentLevel(){return currentLevelIn(starsByLevel,TOTAL)}
