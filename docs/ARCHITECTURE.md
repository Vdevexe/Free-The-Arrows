# Architecture

## Layout

```
index.html                  entry page (dev references; build inlines)
src/main.js                 module load order = bundle order
src/utils/rng.js            mulberry32 deterministic RNG
src/game/solver.js          lane/blockers/solvable/validateBoard (pure)
src/game/level-data.js      shape/difficulty rules, level decoder, metrics
data/levels.json            1,000 frozen boards (encoded strings)
src/state/persistence.js    localStorage wrapper, stars load/parse
src/state/progression.js    pure locking/current-level logic
src/state/streak.js         pure daily/streak logic
src/state/settings-store.js pure settings helpers (volume clamp)
src/state/game-state.js     shared mutable session state
src/ui/themes.js            White/Sepia/Dark, canvas palette, reduced motion
src/game/session.js         loadLevel, HUD, damage feedback, canvas setup
src/game/renderer.js        Canvas 2D board rendering, zoom/pan geometry
src/game/animation.js       escape/bump track animation
src/game/gameplay.js        tryEscape, blocker info, hearts/stars rules
src/ui/celebration.js       Trophy Pop + level complete/failed sheets
src/game/input.js           tap/hold/pinch/pan input, hit testing
src/ui/controls.js          Hint / Undo / Restart
src/ui/levels.js            levels grid, chapters, search, locking UI
src/ui/home.js              home screen, progression line, daily card
src/audio/audio.js          SFX (WebAudio), music, procedural fallback, haptics
src/ui/settings.js          settings sheet, themes, volume sliders, reset
src/app/main.js             QA handle + boot (hash deep links, locking-aware)
src/styles/*.css            themes / game / levels / celebration / home / settings
public/assets/sounds/*.mp3  runtime audio (copied to dist/)
tools/build.mjs             zero-dependency bundler -> dist/
tools/serve.mjs             local-only dev server
tools/validate-levels.mjs   decode+validate+solve all 1,000 levels
tools/smoke-test.mjs        executes built bundle against a DOM stub
tests/*.test.mjs            node:test unit tests for the pure modules
```

## How the split was done

The game grew as one HTML file with clear section banners. Each section
became a module **verbatim** (same code, same save keys, same level
data), with `export` added to top-level declarations and `import` lines
for names used from other modules. Three small pure-logic extractions
were made so they can be unit-tested: `state/progression.js`,
`state/streak.js`, `state/settings-store.js` (+ `parseStars` in
persistence). The runtime wrappers keep their original names/behaviour.

Two deliberate changes from the single-file build, both behaviour-neutral:
1. Background music was a 481 KB base64 data URI inside the script; it
   is now `public/assets/sounds/music.mp3`, loaded like the SFX files.
   `dist/index.html` drops from ~1.16 MB to ~668 KB.
2. Level strings moved to `data/levels.json`, imported by
   `level-data.js` and inlined by the build.

## Bundling, honestly

`tools/build.mjs` concatenates the modules in `src/main.js` order,
stripping import/export syntax (all cross-module names are unique
top-level declarations, so this is safe) and inlining CSS + level data.
Result: one HTML file, no installs, builds offline, portal-friendly.

Known limit: modules share mutable state via imported `let` bindings
(e.g. `board`, `level` in `state/game-state.js`) that other modules
reassign. That works in the concatenated bundle but is **not** valid
runtime ESM semantics, so `src/` cannot be served unbundled yet. The
pure modules (solver, progression, streak, settings-store, level-data,
persistence parsing) are real standalone ESM and are what the tests and
validator import.

## Migration path (when wanted, not required)

1. Move shared mutable state into one exported object
   (`export const S = { level, board, ... }`) or a tiny store with
   getters/setters; update references module by module.
2. Add Vite + TypeScript, point it at `index.html`/`src/main.js`
   (layout already matches), delete `tools/build.mjs`.
3. Capacitor wrap for Android from the same `dist/` output; native
   haptics replace `navigator.vibrate` there.

Do step 1 before step 2 — Vite/Rollup will (correctly) reject
reassigning imported bindings.
