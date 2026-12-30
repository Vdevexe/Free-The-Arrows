# Changelog

## Unreleased — small-height completion modal
- Level Complete modal fits short screens without scrolling:
  compact trophy/stars/spacing/buttons at max-height 600px
  (Replay | Levels fully visible, e.g. 320x568), and a
  two-column layout for landscape phones
  (max-height 450px + min-width 480px). Normal screens unchanged.

## Unreleased — logo, bug fixes, Level Complete redesign
- Final logo everywhere: favicon + Apple touch icon, desktop home
  header mark, Settings About (`public/assets/logo/logo.svg`).
- Bug fixes from playtesting: every blocked collision loses exactly
  1 heart (free-first-bump removed); tap/click always releases the
  arrow — hold-preview lane removed, only Hint shows a path;
  Settings gets a sticky header with close X at the top-right.
- Level Complete is now one seamless centred modal (Trophy Pop
  integrated): trophy, LEVEL N COMPLETE kicker, PERFECT! / EXCELLENT!
  / WELL DONE! / NICE WORK! (CHAPTER COMPLETE! / YOU DID IT!),
  3 arc SVG stars, 2x2 stats grid (arrows/hearts/mistakes/hints),
  Play Level N+1 primary, Replay | Levels secondary. Out of Hearts
  uses the same modal. Buttons work from the first frame.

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
