#!/usr/bin/env node
/* Runtime smoke test for the BUILT bundle (run `npm run build` first).
   Executes dist/index.html's script in Node against a minimal DOM stub
   and drives the QA handle: boot/home render, level load, levels
   screen, locking. Catches bundle/runtime errors without a browser.
   It does not replace a real-browser visual check. */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const android = process.argv.includes("--android");
const html = readFileSync(join(root, android ? "dist-android/index.html" : "dist/index.html"), "utf8");
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];

function makeEl() {
  const el = {
    children: [], options: [], style: {}, dataset: {}, className: "", textContent: "",
    innerHTML: "", value: "", clientWidth: 390, clientHeight: 600,
    offsetWidth: 100, offsetHeight: 100, width: 0, height: 0,
    classList: {
      _s: new Set(),
      add(...c) { c.forEach((x) => this._s.add(x)); },
      remove(...c) { c.forEach((x) => this._s.delete(x)); },
      toggle(c, force) { force ? this._s.add(c) : this._s.delete(c); },
      contains(c) { return this._s.has(c); },
    },
    setAttribute() {}, getAttribute() { return null; },
    addEventListener() {}, removeEventListener() {},
    appendChild(c) { this.children.push(c); return c; },
    querySelector() { return makeEl(); },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 390, height: 600 }; },
    getContext() {
      return new Proxy({}, { get: (t, p) =>
        p === "canvas" ? el : (typeof p === "string" ? () => {} : undefined),
        set: () => true });
    },
    focus() {}, click() {}, setPointerCapture() {},
  };
  return new Proxy(el, {
    get(t, p) { return p in t ? t[p] : undefined; },
    set(t, p, v) { t[p] = v; return true; },
  });
}
const els = new Map();
const storage = new Map();
const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  performance, Math, JSON, Date, Map, Set, Promise, URL,
  requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  localStorage: {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
  },
  navigator: { vibrate: () => true, userAgent: "smoke" },
  location: { hash: "" },
  Audio: class { play() { return Promise.resolve(); } pause() {} },
  fetch: () => Promise.reject(new Error("offline in smoke test")),
  document: {
    documentElement: makeEl(), body: makeEl(),
    getElementById(id) { if (!els.has(id)) els.set(id, makeEl()); return els.get(id); },
    createElement: () => makeEl(),
    querySelector: () => makeEl(), querySelectorAll: () => [],
    addEventListener() {},
  },
};
sandbox.window = sandbox;
sandbox.window.matchMedia = () => ({ matches: false, addEventListener() {} });
const storageListeners = [];
sandbox.window.addEventListener = (type, listener) => {
  if (type === "storage") storageListeners.push(listener);
};
const notifyStorage = key => storageListeners.forEach(listener => listener({key}));
sandbox.globalThis = sandbox;

// Exercise the packaged HTML against a simulated Capacitor bridge.
const events = {};
let minimized = false, savedProfile, impact;
if (android) {
  sandbox.localStorage = new Proxy(sandbox.localStorage, {
    ownKeys: () => [...storage.keys()],
    getOwnPropertyDescriptor: () => ({ configurable: true, enumerable: true })
  });
  sandbox.Capacitor = { Plugins: {
    App: {
      addListener(name, fn) { events[name] = fn; },
      minimizeApp() { minimized = true; }
    },
    Haptics: { async impact(options) { impact = options.style; } },
    Preferences: {
      async get() { return { value: JSON.stringify({ fta_stars: '{"1":3}', unrelated: "skip" }) }; },
      async set({value}) { savedProfile = JSON.parse(value); }
    }
  }};
}
vm.createContext(sandbox);
await vm.runInContext(script, sandbox, { filename: "dist-bundle.js" });

const api = sandbox.window.FreeTheArrows;
if (!api) throw new Error("QA handle window.FreeTheArrows missing");
const checks = [];
const ok = (name, cond) => { checks.push([name, !!cond]); if (!cond) throw new Error("FAIL: " + name); };

ok("TOTAL is 1000", api.TOTAL === 1000);
if (android) {
  ok("restored game data only", api.currentLevel() === 2 && !storage.has("unrelated"));
  ok("profile backup", savedProfile.fta_stars === '{"1":3}');
  api.openSettings();
  events.backButton();
  ok("Back closes settings", !els.get("settingsOverlay").classList.contains("show"));
  els.get("homeOverlay").classList.add("show");
  events.backButton();
  ok("Back minimizes from Home", minimized);
  events.appStateChange({isActive:false});
  events.appStateChange({isActive:true});
  sandbox.performance = { now: () => 5000 };
  els.get("vibrationToggle").onclick();
  ok("disabled haptics stay silent", !impact);
  els.get("vibrationToggle").onclick();
  els.get("resetBtn").onclick();
  els.get("resetBtn").onclick();
  await new Promise(resolve => setImmediate(resolve));
  ok("reset backed up", !savedProfile.fta_stars && api.currentLevel() === 1);
  ok("native haptic", !!impact);
  console.log("Android bridge smoke ok:", checks.map(([n]) => n).join("; "));
  process.exit(0);
}
ok("level 1 unlocked, 2 locked (fresh)", api.isLevelUnlocked(1) && !api.isLevelUnlocked(2));
ok("home state fresh", api.homeState().returning === false && api.homeState().current === 1);
const b54 = api.generateLevel(54);
ok("level 54 generates + solvable", api.validateBoard(b54.arrows, b54.cols, b54.rows) &&
   api.solvable(b54.arrows, b54.cols, b54.rows));
api.loadLevel(1);
api.showLevels();
api.renderHome();
ok("settings defaults", api.getSettings().theme === "white" && api.getSettings().musicVol === 60);
const run = code => vm.runInContext(code, sandbox);
ok("one settings dialog", html.match(/id="settingsOverlay"/g)?.length === 1);
ok("invalid levels stay locked", run("[0,-1,1.5,NaN,TOTAL+1].every(n=>!isUnlockedIn({},n,TOTAL))"));
storage.set("fta_stars", '{"1":3,"2":1}');
run("saveBestScore(1,1);saveBestScore(3,2)");
ok("stale replay preserves other wins and best stars", storage.get("fta_stars") === '{"1":3,"2":1,"3":2}');
storage.set("fta_generation", "other-tab-reset");
storage.delete("fta_stars");
run("saveBestScore(2,3)");
ok("reset rejects stale writes", !storage.has("fta_stars"));
storage.delete("fta_generation");

run("reducedMotion=true; loadLevel(1)");
const hint = els.get("hintBtn");
for (let i = 0; i < 10; i++) hint.onclick();
ok("repeated hint billed once", run("hintsUsed===1"));
run("hintsUsed=3;hintIds.clear();updateHud()");
hint.onclick();
ok("three hints maximum", hint.disabled && run("hintsUsed===3 && !hintIds.size"));
run("hearts=0;board.arrows=[];levelComplete()");
ok("loss cannot award a win", !storage.has("fta_stars") && run("!endMode"));

run("loadLevel(1,{daily:true})");
const count = run("board.arrows.length");
run(`removedStack.push(board.arrows.splice(board.arrows.findIndex(a=>!blockerInfo(a)),1));
  mistakes=1;hintsUsed=2;saveDailyAttempt();loadLevel(1,{daily:true,resume:true})`);
ok("daily restores legal moves and costs", run("board.arrows.length") === count-1 &&
   run("hearts===2 && hintsUsed===2 && removedStack.length===1"));
els.get("undoBtn").onclick();
ok("undo restored move", run("board.arrows.length") === count);
const attempt = JSON.parse(storage.get("fta_attempt"));
// A peer frees an arrow before this tab receives its storage event.
const freeId = run("board.arrows.find(a=>!blockerInfo(a)).id");
storage.set("fta_attempt", JSON.stringify({...attempt,removed:[freeId]}));
hint.onclick();
const shared = JSON.parse(storage.get("fta_attempt"));
ok("hint preserves peer move", shared.removed[0] === freeId && shared.hintsUsed === 3);
ok("peer move remains undoable", run("removedStack[0][0].id") === freeId);
storage.set("fta_attempt", JSON.stringify(attempt));
notifyStorage("fta_attempt");
ok("peer undo refreshes live board", run("removedStack.length===0 && hintsUsed===2"));
storage.set("fta_generation", "remote-reset");
storage.delete("fta_attempt");
run("saveDailyAttempt()");
ok("stale Daily cannot restore reset", !storage.has("fta_attempt"));
storage.delete("fta_generation");
storage.set("fta_attempt", JSON.stringify({...attempt,removed:["invalid"]}));
run("loadLevel(1,{daily:true,resume:true})");
ok("invalid daily history discarded", run("hearts===3 && hintsUsed===0 && !removedStack.length"));
run("hearts=0;saveDailyAttempt()");
ok("expired attempt no longer offered", !storage.has("fta_attempt") && api.homeState().daily !== "in-progress");
sandbox.location.hash = "#daily";
sandbox.history = { replaceState(_state, _title, url) {
  ok("reset preserves game path and query", url === "/game/?test");
  sandbox.location.hash = "";
} };
sandbox.location.pathname = "/game/";
sandbox.location.search = "?test";
let reloaded = false;
sandbox.location.reload = () => { reloaded = !sandbox.location.hash; };
storage.set("fta_generation", "remote-reset");
notifyStorage("fta_generation");
ok("peer reset reloads without Daily link", reloaded);
storage.delete("fta_generation");
sandbox.location.hash = "#daily";
els.get("resetBtn").onclick();
els.get("resetBtn").onclick();
ok("local reset clears Daily link and progress", !sandbox.location.hash &&
   !storage.has("fta_attempt") && api.homeState().daily === "ready");
// Completing the campaign makes View Levels the primary result action.
// Canceling the picker must leave that action usable for a second visit.
run("loadLevel(TOTAL); for(let n=1;n<TOTAL;n++) starsByLevel[n]=3; board.arrows=[]; levelComplete()");
const shown = id => els.get(id).classList.contains("show");
els.get("nextBtn").onclick();
ok("final action opens picker", shown("levelsOverlay"));
els.get("levelsCloseBtn").onclick();
ok("cancel returns to campaign results", shown("endOverlay") && !shown("levelsOverlay"));
els.get("nextBtn").onclick();
ok("can reopen picker after cancel", shown("levelsOverlay"));
els.get("levelsPlayBtn").onclick();
ok("choosing a level leaves results", !shown("endOverlay") && !shown("levelsOverlay") &&
   run("level===TOTAL && !endMode && board.arrows.length>0"));
console.log("smoke ok:", checks.map(([n]) => n).join("; "));
