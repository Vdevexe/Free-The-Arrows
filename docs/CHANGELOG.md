# Changelog

## Unreleased — project restructure
- Split the single-file build into a structured project: ES modules in
  `src/` (game / ui / state / audio / styles), frozen levels in
  `data/levels.json`, sounds in `public/assets/sounds/`, zero-dependency
  build (`tools/build.mjs`) producing single-file `dist/index.html`.
- Music moved from embedded base64 to `assets/sounds/music.mp3`
  (dist HTML ~1.16 MB -> ~668 KB). No gameplay, level, save, theme,
  settings, home, or locking changes.
- Added unit tests (solver, progression/locking, streak, settings),
  level validator (1,000/1,000 solvable), bundle smoke test, docs.

## Before the restructure (single-file era, summary)
- Home redesign: new/returning states, interactive preview, streak,
  5-node progression, Daily card, desktop two-column + weekly tracker.
- Levels grid: completed/current/locked states, stars, padlocks,
  unlock animation, real progression locking.
- Themes (White/Sepia/Dark) + settings with music/SFX volume sliders.
- Trophy Pop celebration (upward-fade confetti, no circles).
- Generator-v3 rebuild: 1,000 competitor-scale levels, 347 shape
  boards, Daily Puzzle, chapters, difficulty labels.
- Haptics (independent of mute), red damage vignette, soft ElevenLabs
  sounds, pinch zoom, in-cell tap accuracy.
- Echo Pair added, then removed completely at owner's direction.
