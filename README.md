# Free the Arrows

<p align="center"><img src="public/assets/logo/logo.svg" alt="Free the Arrows logo" width="160"></p>

Original arrow-escape puzzle game for web (Android via Capacitor later).
Tap an arrow: if the lane ahead of its head is clear it escapes along its
own bent path; if blocked it collides and you lose a heart. Clear every
arrow to finish the level. No timer.

- **1,000 frozen levels**, every one solver-verified solvable, ~100% board
  fill at competitor scale (up to ~140 arrows late game)
- **347 shape boards** (apple, tiger, elephant, guitar, plane, 40 kinds),
  a shape every 3rd level, milestone shapes every 50th
- **Daily Puzzle** with gentle streak, named chapters, Normal/Hard/Super
  Hard difficulty waves, real level locking with stars
- White / Sepia / Dark themes, music + SFX volume sliders, haptics
  (independent of mute), red damage vignette, Trophy Pop celebration
- Pinch zoom/pan, in-cell tap accuracy, Hint / Undo / Restart, 3 hearts

## Run / build / test

Zero dependencies — nothing to install, works offline. Node ≥ 20.

```sh
npm run dev            # build + local dev server on http://localhost:5173
npm run build          # -> dist/index.html + dist/assets/sounds/
npm test               # unit tests (solver, progression, streak, settings)
npm run validate-levels  # decode + validate + solve all 1,000 levels
npm run smoke          # build + execute bundle against a DOM stub
npm run check          # all of the above
```

`dist/index.html` is a single self-contained file (levels inlined);
sounds are copied alongside it. That shape suits web portals and a
future Capacitor wrap.

## Architecture

ES modules under `src/`, bundled by the tiny zero-dependency
`tools/build.mjs`. See `docs/ARCHITECTURE.md` for the module map, the
honest limits of the current bundling, and the Vite/TypeScript migration
path. Game design summary: `docs/GAME_DESIGN.md`. Remaining work:
`docs/ROADMAP.md`. Asset licensing: `docs/LICENSES.md` — **read before
any commercial release**.

## Publishing boundary

**Do not publish or host this game publicly without the owner's explicit
approval.** No portal submission, no public link, no store listing until
that approval is given. The dev server is local-only.

The pre-refactor single-file build is kept untouched as a backup
reference outside this folder (`your_files/free-the-arrows/`).
