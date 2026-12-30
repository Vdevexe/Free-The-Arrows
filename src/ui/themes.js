/* src/ui/themes.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { loadStars, store } from "../state/persistence.js";
import { board, hearts } from "../state/game-state.js";
import { canvas, updateHud } from "../game/session.js";
import { draw } from "../game/renderer.js";

/* canvas palette; applyTheme swaps it to match the CSS variables */
export const COL={ink:"#111111",blue:"#1463EB",red:"#E5484D",amber:"#E8930C",
  yellow:"#F2B705",green:"#1FA36B",bg:"#FAF8F0",dot:"#DCD6C8",
  emptyHeart:"#D8D2C2",shapeTint:"rgba(20,99,235,0.055)"};
export const THEMES={
  white:{scheme:"light",bar:"#FAF8F0",col:{ink:"#111111",blue:"#1463EB",
    red:"#E5484D",amber:"#E8930C",yellow:"#F2B705",green:"#1FA36B",
    bg:"#FAF8F0",dot:"#DCD6C8",emptyHeart:"#D8D2C2",
    shapeTint:"rgba(20,99,235,0.055)"}},
  sepia:{scheme:"light",bar:"#F4E7CD",col:{ink:"#4A2E18",blue:"#1756C4",
    red:"#D63A2F",amber:"#C77400",yellow:"#E8A90C",green:"#1E8A5A",
    bg:"#F4E7CD",dot:"#D8BE93",emptyHeart:"#CDB287",
    shapeTint:"rgba(23,86,196,0.07)"}},
  dark:{scheme:"dark",bar:"#101623",col:{ink:"#F2F5FA",blue:"#5B9BFF",
    red:"#FF6B6F",amber:"#FFAA33",yellow:"#FFC933",green:"#2ECC8F",
    bg:"#101623",dot:"#2A364D",emptyHeart:"#46536B",
    shapeTint:"rgba(91,155,255,0.11)"}}
};
export let themeName=store.get("fta_theme","white");
if(!THEMES[themeName])themeName="white";
export let vibrationOn=store.get("fta_vibration","on")!=="off";
export const systemReducedMotion=!!(window.matchMedia&&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches);
export const storedMotion=store.get("fta_reduced_motion",null);
export let reducedMotion=storedMotion==null?systemReducedMotion:storedMotion==="on";
export function applyTheme(name,persist){
  if(!THEMES[name])name="white";
  themeName=name;
  document.documentElement.dataset.theme=name;
  Object.assign(COL,THEMES[name].col);
  const cs=document.querySelector('meta[name="color-scheme"]');
  if(cs)cs.setAttribute("content",THEMES[name].scheme);
  const tc=document.querySelector('meta[name="theme-color"]');
  if(tc)tc.setAttribute("content",THEMES[name].bar);
  document.querySelectorAll("[data-theme-choice]").forEach(b=>{
    const on=b.dataset.themeChoice===name;
    b.classList.toggle("selected",on);
    b.setAttribute("aria-pressed",String(on));
  });
  if(persist)store.set("fta_theme",name);
  if(board){updateHud();draw()} /* hearts + board repaint in the new theme */
}
export function applyReducedMotion(){
  document.documentElement.classList.toggle("rm",reducedMotion);
}
/* Real progression: unlocking derives from saved stars (completed
   levels + the first uncompleted one). The old testing flag that
   unlocked everything is retired; saved stars are untouched. */
store.remove("fta_unlocked");
export let starsByLevel=loadStars();
applyTheme(themeName,false);
applyReducedMotion();
