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
export const hashLevel=parseInt((location.hash.match(/level=(\d+)/)||[])[1],10);
if(location.hash.indexOf("daily")>=0){
  document.getElementById("homeOverlay").classList.remove("show");
  loadLevel(dailyLevelForDate(new Date()),{daily:true});
}else if(hashLevel>=1&&hashLevel<=TOTAL&&isLevelUnlocked(hashLevel)){
  document.getElementById("homeOverlay").classList.remove("show");
  loadLevel(hashLevel);
}else loadLevel(Math.min(currentLevel(),TOTAL));
