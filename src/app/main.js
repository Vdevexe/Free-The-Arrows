/* src/app/main.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { solvable, validateBoard } from "../game/solver.js";
import { SHAPE_ORDER, LEVEL_DATA, difficultyForLevel, generateLevel, levelMetrics, shapeForLevel } from "../game/level-data.js";
import { TOTAL } from "../state/persistence.js";
import { dailyLevelForDate } from "../state/streak.js";
import { level } from "../state/game-state.js";
import { applyTheme, reducedMotion, themeName, vibrationOn } from "../ui/themes.js";
import { loadLevel, view } from "../game/session.js";
import { baseStroke, headSize, px } from "../game/renderer.js";
import { arrowAt } from "../game/input.js";
import { isLevelUnlocked, showLevels } from "../ui/levels.js";
import { currentLevel, homeState, recordActivity, renderHome } from "../ui/home.js";
import { musicOn, musicVol, sfxOn, sfxVol } from "../audio/audio.js";
import { openSettings } from "../ui/settings.js";

/* QA handle: lets tests verify generation/metrics without touching the DOM */
window.FreeTheArrows={generateLevel,levelMetrics,solvable,validateBoard,TOTAL,view,arrowAt,px,baseStroke,headSize,LEVEL_DATA,loadLevel,shapeForLevel,difficultyForLevel,dailyLevelForDate,SHAPE_ORDER,applyTheme,openSettings,homeState,renderHome,recordActivity,showLevels,isLevelUnlocked,currentLevel,getSettings:()=>({theme:themeName,musicOn,sfxOn,vibrationOn,reducedMotion,musicVol,sfxVol})};

/* #level=N opens that level directly when it is unlocked; a locked
   deep link lands on the home screen like any other locked entry */
export const hashLevel=parseInt((location.hash.match(/^#level=(\d+)$/)||[])[1],10);
if(location.hash==="#daily"){
  document.getElementById("homeOverlay").classList.remove("show");
  loadLevel(dailyLevelForDate(new Date()),{daily:true,resume:true});
}else if(hashLevel>=1&&hashLevel<=TOTAL&&isLevelUnlocked(hashLevel)){
  document.getElementById("homeOverlay").classList.remove("show");
  loadLevel(hashLevel);
}else loadLevel(Math.min(currentLevel(),TOTAL));

// Only the top layer owns input. Remember the last control per layer so
// closing a picker restores its caller, including a win or loss dialog.
if(window.MutationObserver){
  const layers=["app","homeOverlay","howOverlay","settingsOverlay","endOverlay","levelsOverlay"]
    .map(id=>document.getElementById(id));
  const previous=new Map();
  let active=null;
  function syncLayers(){
    const next=layers.filter(el=>el.classList.contains("show")).pop()||layers[0];
    if(active===next)return;
    const old=active;
    active=next;
    for(const layer of layers)layer.inert=layer!==active;
    if(!old||active.contains(document.activeElement))return;
    const last=previous.get(active);
    const target=last?.isConnected&&!last.disabled&&last.getClientRects().length
      ?last:active.querySelector("#board,#nextBtn,#settingsXBtn,#levelsCloseBtn,#howGotItBtn,#playBtn");
    target?.focus({preventScroll:true});
  }
  document.addEventListener("focusin",event=>{
    const layer=layers.find(el=>el.contains(event.target));
    if(layer)previous.set(layer,event.target);
  });
  document.addEventListener("keydown",event=>{
    if(event.key!=="Tab"||active===layers[0])return;
    const controls=[...active.querySelectorAll("button:enabled,input:enabled,select:enabled,[tabindex='0']")]
      .filter(el=>el.getClientRects().length);
    const first=controls[0],last=controls.at(-1);
    if(!first)return;
    if(!active.contains(document.activeElement)||document.activeElement===(event.shiftKey?first:last)){
      event.preventDefault();
      (event.shiftKey?last:first).focus();
    }
  });
  const observer=new MutationObserver(syncLayers);
  for(const layer of layers.slice(1))observer.observe(layer,{attributes:true,attributeFilter:["class"]});
  syncLayers();
}
