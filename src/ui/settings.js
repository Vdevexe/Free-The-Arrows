/* src/ui/settings.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { key } from "../game/solver.js";
import { clearProgress, store } from "../state/persistence.js";
import { clampVol } from "../state/settings-store.js";
import { animating, board, level, pendingUnlock } from "../state/game-state.js";
import { COL, applyReducedMotion, applyTheme, reducedMotion, starsByLevel, vibrationOn } from "./themes.js";
import { canvas, loadLevel } from "../game/session.js";
import { draw } from "../game/renderer.js";
import { clearGameRoute, paintDailyBtn, paintSoundToggle } from "./home.js";
import { hasMusic, haptic, music, musicOn, musicVol, musicVolume, playSfx, sfxGain, sfxOn, sfxVol, sfxVolume, startMusic, stopMusic, tone, unlockAudio } from "../audio/audio.js";

/* ================= settings screen =================
   Theme swatches apply instantly everywhere (CSS variables for the
   page, COL for the canvas) and persist. Music/effects each have a
   master switch plus a 0-100% volume slider with live preview;
   vibration and reduced motion are independent switches. */
export const settingsOverlay=document.getElementById("settingsOverlay");
export function paintSwitch(id,on){
  document.getElementById(id).setAttribute("aria-checked",String(on));
}
export function paintSettings(){
  if(!hasMusic){
    document.getElementById("musicRow").style.display="none";
    document.getElementById("musicSlider").style.display="none";
  }
  paintSwitch("musicToggle",musicOn);
  paintSwitch("sfxToggle",sfxOn);
  paintSwitch("vibrationToggle",vibrationOn);
  paintSwitch("motionToggle",reducedMotion);
  const mv=document.getElementById("musicVol"),
        sv=document.getElementById("sfxVol");
  mv.value=String(musicVol);sv.value=String(sfxVol);
  document.getElementById("musicVolVal").textContent=musicVol+"%";
  document.getElementById("sfxVolVal").textContent=sfxVol+"%";
}
export function openSettings(){
  if(animating)return;
  paintSettings();
  settingsOverlay.classList.add("show");
  settingsOverlay.querySelector(".panel").scrollTop=0;
}
export function closeSettings(){
  disarmReset();
  document.getElementById("resetNote").textContent="";
  settingsOverlay.classList.remove("show");
}
document.getElementById("settingsBtn").onclick=openSettings;
document.getElementById("homeSettingsBtn").onclick=openSettings;
document.getElementById("settingsCloseBtn").onclick=closeSettings;
document.getElementById("settingsXBtn").onclick=closeSettings;
settingsOverlay.addEventListener("pointerdown",e=>{
  if(e.target===settingsOverlay)closeSettings();
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&settingsOverlay.classList.contains("show"))
    closeSettings();
});
document.querySelectorAll("[data-theme-choice]").forEach(b=>{
  b.onclick=()=>applyTheme(b.dataset.themeChoice,true);
});
document.getElementById("musicToggle").onclick=()=>{
  musicOn=!musicOn;
  store.set("fta_music",musicOn?"on":"off");
  paintSettings();paintSoundToggle();
  if(musicOn)unlockAudio();else stopMusic();
};
document.getElementById("sfxToggle").onclick=()=>{
  sfxOn=!sfxOn;
  store.set("fta_sfx",sfxOn?"on":"off");
  paintSettings();paintSoundToggle();
  /* the shared button-click handler previews the switch turning on */
};
document.getElementById("vibrationToggle").onclick=()=>{
  vibrationOn=!vibrationOn;
  store.set("fta_vibration",vibrationOn?"on":"off");
  paintSettings();
  if(vibrationOn)haptic([18],3); /* feel the new state at once */
};
document.getElementById("motionToggle").onclick=()=>{
  reducedMotion=!reducedMotion;
  store.set("fta_reduced_motion",reducedMotion?"on":"off");
  applyReducedMotion();
  paintSettings();
  if(board)draw();
};
/* volume sliders: apply + persist live, with a preview. Dragging the
   music slider starts the music (the drag is the user gesture autoplay
   needs); the effects slider ticks a sample at the new level. */
document.getElementById("musicVol").addEventListener("input",e=>{
  musicVol=clampVol(e.target.value,60);
  document.getElementById("musicVolVal").textContent=musicVol+"%";
  store.set("fta_music_vol",String(musicVol));
  if(!musicOn)return;
  if(music.paused)startMusic();
  else music.volume=musicVolume();
});
export let lastVolPreviewAt=0;
export function previewSfxVolume(force){
  if(!sfxOn)return;
  const now=performance.now();
  if(!force&&now-lastVolPreviewAt<180)return;
  lastVolPreviewAt=now;
  if(!playSfx("button",0.55))tone(880,880,0.09,"sine",0.03,0);
}
document.getElementById("sfxVol").addEventListener("input",e=>{
  sfxVol=clampVol(e.target.value,70);
  document.getElementById("sfxVolVal").textContent=sfxVol+"%";
  store.set("fta_sfx_vol",String(sfxVol));
  if(sfxGain)sfxGain.gain.value=sfxVolume();
  previewSfxVolume(false);
});
document.getElementById("sfxVol").addEventListener("change",
  ()=>previewSfxVolume(true));
document.getElementById("howBtn").onclick=()=>{
  const panel=document.getElementById("howPanel");
  const open=panel.hidden;
  panel.hidden=!open;
  document.getElementById("howBtn").setAttribute("aria-expanded",String(open));
};
/* reset progress: two-tap confirm, theme/settings are kept */
export let resetArmed=false,resetArmTimer=null;
export const resetBtn=document.getElementById("resetBtn");
export function disarmReset(){
  resetArmed=false;clearTimeout(resetArmTimer);
  resetBtn.classList.remove("armed");
  resetBtn.querySelector("span").textContent="Reset progress";
}
resetBtn.onclick=()=>{
  const note=document.getElementById("resetNote");
  if(!resetArmed){
    resetArmed=true;
    resetBtn.classList.add("armed");
    resetBtn.querySelector("span").textContent="Tap again to reset everything";
    note.textContent="This clears your stars, daily streak and progress. "+
      "Your theme and settings stay as they are.";
    resetArmTimer=setTimeout(()=>{disarmReset();note.textContent=""},4000);
    return;
  }
  disarmReset();
  clearGameRoute();
  clearProgress();
  loadLevel(1);
  document.getElementById("homeOverlay").classList.add("show");
  starsByLevel={};pendingUnlock=null;
  paintDailyBtn();
  note.textContent="Progress reset. Fresh start!";
};
paintSettings();paintSoundToggle();
