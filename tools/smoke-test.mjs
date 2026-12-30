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
const html = readFileSync(join(root, "dist/index.html"), "utf8");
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
sandbox.window.addEventListener = () => {};
sandbox.globalThis = sandbox;

vm.createContext(sandbox);
vm.runInContext(script, sandbox, { filename: "dist-bundle.js" });

const api = sandbox.window.FreeTheArrows;
if (!api) throw new Error("QA handle window.FreeTheArrows missing");
const checks = [];
const ok = (name, cond) => { checks.push([name, !!cond]); if (!cond) throw new Error("FAIL: " + name); };

ok("TOTAL is 1000", api.TOTAL === 1000);
ok("level 1 unlocked, 2 locked (fresh)", api.isLevelUnlocked(1) && !api.isLevelUnlocked(2));
ok("home state fresh", api.homeState().returning === false && api.homeState().current === 1);
const b54 = api.generateLevel(54);
ok("level 54 generates + solvable", api.validateBoard(b54.arrows, b54.cols, b54.rows) &&
   api.solvable(b54.arrows, b54.cols, b54.rows));
api.loadLevel(1);
api.showLevels();
api.renderHome();
ok("settings defaults", api.getSettings().theme === "white" && api.getSettings().musicVol === 60);
console.log("smoke ok:", checks.map(([n]) => n).join("; "));
