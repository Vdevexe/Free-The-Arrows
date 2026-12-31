/* src/audio/audio.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { store } from "../state/persistence.js";
import { clampVol } from "../state/settings-store.js";
import { escapeLadder, hearts, lastEscapeAt, level } from "../state/game-state.js";
import { vibrationOn } from "../ui/themes.js";
import { canvas } from "../game/session.js";

/* ================= sound: ElevenLabs files + music =================
   Real generated SFX (assets/sounds/*.mp3), decoded up front so playback
   has no lag and escapes can pitch up slightly per consecutive free.
   If a file ever fails to load/decode, the old procedural tone for that
   event plays instead, so the game is never silently broken. */
// tools/build.mjs fills this list from the files distributed with this build.
export const packagedSounds=[];
export const hasMusic=packagedSounds.includes("music.mp3");
export const SFX_FILES={tap:"tap",escape:"escape",bump:"bump",
  hint:"hint",undo:"undo","heart-lost":"heart-lost",
  "level-complete":"level-complete",star:"star",
  button:"button","out-of-hearts":"out-of-hearts"};
export const sfxBuffers={};
export let audioCtx=null,sfxGain=null;
/* music and effects are independent masters, each with its own volume;
   the old single fta_sound mute seeds both on first run */
export const legacySoundOff=store.get("fta_sound","on")==="off";
export let musicOn=hasMusic&&store.get("fta_music",legacySoundOff?"off":"on")!=="off";
export let sfxOn=store.get("fta_sfx",legacySoundOff?"off":"on")!=="off";
export let musicVol=clampVol(store.get("fta_music_vol","60"),60);
export let sfxVol=clampVol(store.get("fta_sfx_vol","70"),70);
/* slider % -> gain: defaults (60 / 70) reproduce the original levels
   (music element 0.25, sfx master gain 0.35) */
export function musicVolume(){return musicVol/100*0.42}
export function sfxVolume(){return sfxVol/100*0.5}
export let musicStarted=false;
export const music=hasMusic?new Audio("assets/sounds/music.mp3"):new Audio();
music.loop=true;music.preload="auto";music.volume=0;
export function ensureAudio(){
  try{
    if(!audioCtx){
      audioCtx=new(window.AudioContext||window.webkitAudioContext)();
      sfxGain=audioCtx.createGain();sfxGain.gain.value=sfxVolume();
      const soften=audioCtx.createBiquadFilter();
      soften.type="lowpass";soften.frequency.value=4500;soften.Q.value=0.4;
      sfxGain.connect(soften);soften.connect(audioCtx.destination);
    }
    if(audioCtx.state==="suspended")audioCtx.resume();
  }catch(e){}
  return audioCtx;
}
/* preload + decode every SFX at load (context starts suspended; decoding
   still works, playback waits for the first tap to unlock audio) */
(function preloadSfx(){
  /* decode via OfflineAudioContext: no autoplay warning, and the buffers
     play back fine on the real context created at first tap */
  let ctx=null;
  try{ctx=new(window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,44100)}
  catch(e){ctx=null}
  if(!ctx||!window.fetch)return;
  for(const name of Object.keys(SFX_FILES)){
    if(!packagedSounds.includes(SFX_FILES[name]+".mp3"))continue;
    fetch("assets/sounds/"+SFX_FILES[name]+".mp3")
      .then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer()})
      .then(buf=>ctx.decodeAudioData(buf))
      .then(decoded=>{sfxBuffers[name]=decoded})
      .catch(()=>{/* procedural fallback covers this sound */});
  }
})();
export const sfxLastAt={};
export function playSfx(name,vol,rate,delay){
  if(!sfxOn)return false;
  if(name==="tap"||name==="button"){
    const now=performance.now();
    if(now-(sfxLastAt[name]||0)<80)return true; /* no same-sound spam */
    sfxLastAt[name]=now;
  }
  const ctx=ensureAudio(),buf=sfxBuffers[name];
  if(!ctx||!buf)return false;
  try{
    const src=ctx.createBufferSource(),g=ctx.createGain();
    src.buffer=buf;
    src.playbackRate.value=rate||1;
    g.gain.value=vol==null?0.9:vol;
    src.connect(g);g.connect(sfxGain);
    src.start(ctx.currentTime+(delay||0));
    return true;
  }catch(e){return false}
}
/* background music: only ever starts from a user gesture (autoplay rules),
   fades in low under the SFX, pauses when muted or the tab is hidden */
export function startMusic(){
  if(!musicOn||musicStarted&&!music.paused)return;
  musicStarted=true;
  const p=music.play();
  if(p&&p.catch)p.catch(()=>{musicStarted=false});
  const t0=performance.now();
  (function fade(){
    const t=Math.min(1,(performance.now()-t0)/1400);
    music.volume=musicVolume()*t;
    if(t<1&&musicOn&&!music.paused)requestAnimationFrame(fade);
  })();
}
export function stopMusic(){music.pause();music.volume=0}
export let duckTimer=null;
export function duckMusic(){
  if(!musicOn||music.paused)return;
  music.volume=musicVolume()*0.4;
  clearTimeout(duckTimer);
  duckTimer=setTimeout(()=>{if(musicOn&&!music.paused)music.volume=musicVolume()},1800);
}
export function unlockAudio(){ensureAudio();startMusic()}
document.addEventListener("pointerdown",unlockAudio,true);
document.addEventListener("keydown",unlockAudio,true);
document.addEventListener("visibilitychange",()=>{
  if(document.hidden)stopMusic();
  else if(musicStarted)startMusic();
});
/* UI buttons click; Hint/Undo have their own sounds, canvas arrows
   use tap/escape/bump. Settings switches ride this too: turning
   effects/vibration off silences its own click, turning them on
   previews the new state. */
document.addEventListener("click",e=>{
  const b=e.target.closest?e.target.closest("button"):null;
  if(!b||b.disabled)return;
  if(b.id==="hintBtn"||b.id==="undoBtn")return;
  if(!playSfx("button",0.2))tone(880,880,0.06,"sine",0.02,0);
  haptic(HAPTIC.button); /* rate limiter drops the duplicate on Restart */
});

/* procedural fallback tones (only if an mp3 is unavailable) */
export function tone(f0,f1,dur,type,vol,delay){
  if(!sfxOn)return;
  try{
    const ctx=ensureAudio();if(!ctx)return;
    const t0=ctx.currentTime+(delay||0);
    const o=ctx.createOscillator(),g=ctx.createGain();
    o.type=type;
    o.frequency.setValueAtTime(f0,t0);
    if(f1&&f1!==f0)o.frequency.exponentialRampToValueAtTime(f1,t0+dur);
    g.gain.setValueAtTime(0.0001,t0);
    g.gain.linearRampToValueAtTime(vol,t0+0.005);
    g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    o.connect(g);g.connect(sfxGain||ctx.destination);
    o.start(t0);o.stop(t0+dur+0.02);
  }catch(e){}
}
export const LADDER=[523.25,587.33,659.25,783.99,880,1046.5];
export function tapSound(){if(!playSfx("tap",0.25))tone(740,660,0.06,"triangle",0.02,0)}
export function escapeSound(){
  const now=performance.now();
  if(now-lastEscapeAt>4000)escapeLadder=0;
  lastEscapeAt=now;
  /* each consecutive escape pitches up a touch: 1.00 -> 1.12 */
  const rate=1+Math.min(escapeLadder,6)*0.02;
  escapeLadder++;
  if(playSfx("escape",0.45,rate))return;
  const f=LADDER[Math.min(escapeLadder-1,LADDER.length-1)];
  tone(f,f*1.5,0.22,"sine",0.045,0);
  tone(f*2,f*2,0.1,"triangle",0.012,0);
}
export function bumpSound(){
  const ok=playSfx("bump",0.35);
  playSfx("heart-lost",0.3,1,0.14); /* staggered + ducked, never stacked loud */
  if(!ok){
    tone(196,147,0.13,"triangle",0.05,0);
    tone(98,98,0.14,"sine",0.035,0);
  }
}
export function hintSound(){
  if(playSfx("hint",0.35))return;
  tone(880,880,0.12,"sine",0.028,0);
  tone(1318.5,1318.5,0.16,"sine",0.022,0.09);
}
export function undoSound(){
  if(!playSfx("undo",0.25))tone(659.25,523.25,0.1,"sine",0.022,0);
}
/* soft fanfare under the trophy pop; each stamped star pops separately */
export function completeSound(stars){
  duckMusic();
  const ok=playSfx("level-complete",0.42);
  for(let i=0;i<stars;i++)playSfx("star",0.28,1+i*0.07,i*0.26);
  if(!ok&&stars>0){
    const notes=[523.25,659.25,783.99];
    for(let i=0;i<stars;i++)tone(notes[i],notes[i],0.5,"sine",0.04,i*0.26);
  }
}
export function starSound(i){
  if(!playSfx("star",0.28,1+i*0.07)){
    const notes=[523.25,659.25,783.99];
    tone(notes[i]||783.99,notes[i]||783.99,0.5,"sine",0.04,0);
  }
}
export function failSound(){
  if(!playSfx("out-of-hearts",0.35))tone(329.63,261.63,0.35,"triangle",0.035,0);
}
/* Smooth haptics: short, gentle patterns. Feature-detected (iOS Safari
   has no navigator.vibrate — degrades silently) and rate-limited so
   rapid taps never buzz-spam: a stronger event (escape/collide) may
   override a light tick, but light ticks within 80ms of the last buzz
   are dropped. Pan/zoom never vibrates. Vibration is independent of
   music and effects: it stays on when sound is off, and only the
   Vibration setting turns it off. */
export const HAPTIC={tap:8,button:6,escape:[10,30,18],star:14,
  bump:[20,40,20],collide:[35,50,35],complete:[20,60,30,60,50],
  fail:[35,60,35,60,50]};
export let lastHapticAt=0,lastHapticPriority=0;
export function haptic(pattern,priority){
  if(!vibrationOn)return;
  const now=performance.now(),p=priority||1;
  if(now-lastHapticAt<80&&p<=lastHapticPriority)return;
  lastHapticAt=now;lastHapticPriority=p;
  const nativeHaptics=window.Capacitor?.Plugins?.Haptics;
  if(nativeHaptics){
    const style=p>=3?"HEAVY":p===2?"MEDIUM":"LIGHT";
    nativeHaptics.impact({style}).catch(()=>{});
    return;
  }
  try{if(navigator.vibrate)navigator.vibrate(pattern)}catch(e){}
}
