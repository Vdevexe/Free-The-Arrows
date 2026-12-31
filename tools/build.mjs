#!/usr/bin/env node
/* Zero-dependency build: bundles the ES modules in src/ (in the order
   declared by src/main.js) and the CSS partials into a single-file
   dist/index.html, and copies public/ assets to dist/.
   Why not Vite yet: the game must build offline with no installs and
   ship as one HTML file for web portals. The module layout is already
   Vite-compatible; see docs/ARCHITECTURE.md for the migration path.
   The bundler is intentionally tiny: it strips import/export syntax
   (all cross-module names are unique top-level declarations) and
   inlines data/levels.json where level-data.js imports it. */
import { readdirSync, readFileSync, writeFileSync, mkdirSync, cpSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

// module order comes from src/main.js so there is one source of truth
const order = [...read("src/main.js").matchAll(/import "\.\/(.+?)";/g)]
  .map((m) => "src/" + m[1]);
if (!order.length) throw new Error("no modules found in src/main.js");

const levelsJson = read("data/levels.json").trim();
const sounds = join(root, "public/assets/sounds");
const packagedSounds = readdirSync(sounds)
  .filter(name => /^[a-z-]+[.]mp3$/.test(name) && statSync(join(sounds, name)).size > 0);
let js = '"use strict";\n';
for (const file of order) {
  let code = read(file);
  code = code
    .replace("const packagedSounds=[]", () => "const packagedSounds="+JSON.stringify(packagedSounds))
    .replace(/^import LEVEL_DATA from .*$/m, `const LEVEL_DATA = ${levelsJson};`)
    .replace(/^import .*$/gm, "")
    .replace(/^export \{[^}]*\};?$/gm, "")
    .replace(/^export /gm, "");
  js += `\n/* ---- ${file} ---- */\n` + code;
}
if (/\bimport\s|\bexport\s/.test(js.replace(/\/\*[\s\S]*?\*\//g, "")))
  throw new Error("unbundled import/export left in output");

let css = "";
for (const m of read("src/styles/main.css").matchAll(/@import "\.\/(.+?)";/g))
  css += `\n/* ---- src/styles/${m[1]} ---- */\n` + read("src/styles/" + m[1]);

const android = process.argv.includes("--android");
const output = android ? "dist-android" : "dist";
if (android) {
  js = read("src/android/bootstrap.js") + "\nbootAndroid((plugins, backup) => {\n" +
    js + "\n" + read("src/android/controls.js") + "\n});";
}
let html = read("index.html")
  .replace('<link rel="stylesheet" href="src/styles/main.css">',
           () => `<style>${css}\n</style>`)
  .replace('<script type="module" src="src/main.js"></script>',
           () => `<script>${js}\n</script>`);
if (html.includes("src/main.js") || html.includes("main.css"))
  throw new Error("index.html placeholders were not replaced");

// Let Capacitor apply native cutout/keyboard insets exactly once.
if (android) html = html.replace("viewport-fit=cover", "viewport-fit=contain");
mkdirSync(join(root, output), { recursive: true });
writeFileSync(join(root, output, "index.html"), html);
cpSync(join(root, "public"), join(root, output), { recursive: true });
console.log(`built ${output}/index.html ${(statSync(join(root, output, "index.html")).size / 1024).toFixed(0)} KB ` +
            `(${order.length} modules, levels inlined, public/ copied)`);
