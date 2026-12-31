# Game design (summary)

Full research lives in the parent `game-project/` folder
(`design-research/`, `workstreams/`, rebuild reports). This is the
settled design the code implements — do not re-litigate without the owner.

## Core loop
- Each arrow is a bent polyline with a head. Tap it: the head travels
  straight, the body follows its own path. Only the lane ahead of the
  head matters. Clear lane = escapes; blocked = collision + lose a heart.
- 3 hearts, no timer, Hint / Undo / Restart. Each blocked move costs one heart.
  Three hints per attempt. A Daily win counts toward the streak only.
- Removing arrows opens lanes — dependency chains are the puzzle.

## Levels
- 1,000 frozen boards, same for every player, generated offline with
  generator v3 (Hamiltonian path cover at ~100% fill, cut into long
  multi-bend arrows, simulated annealing over removal order), then
  solver-verified. Never generate large boards at runtime.
- Competitor scale: ~76 arrows at levels 31–100 rising to ~122 at
  501–1000; harder step at level 200; difficulty waves with
  Normal/Hard/Super Hard labels.
- Shape boards every 3rd level (347 total, 40 kinds: apple, tiger, …),
  milestone shape every 50th, boxed compartment boards mixed in.
- Real progression: completed = light blue + stars, replayable;
  current = first uncompleted, solid blue; locked = grey + padlock.
  Search/pagination/deep links cannot bypass locking.

## Look & feel
- Simple flat Transit Poster style: white/cream background, thin black
  arrows, bold blue highlight, red hearts. Sepia and Dark themes.
- Screen in 3 non-overlapping parts: top hearts/level, middle complete
  board (maximum space), bottom Hint/Undo/Restart. Pinch zoom, no zoom
  buttons, no CLEAR/BLOCKED chips, no instruction text, no board letters.
- Tap accuracy: a tap counts for the arrow in that cell, never a neighbour.
- Soft SFX (never loud/irritating), background music, separate volume
  sliders. Haptics on tap/escape/collision — **must work when sound is
  off**. Red damage vignette + low-health pulse on heart loss.
- Level complete: Trophy Pop — trophy bounces in with golden glow,
  confetti shoots up from both corners, decelerates, fades, never falls
  back; then hearts, stars, results sheet. No circle/ring animation,
  no shine sweep.
- Home: new-player interactive preview vs returning-player streak,
  5-node progression line, Continue, Daily card. Daily Puzzle + gentle
  streak (completing any level or the Daily counts once per day).

## Removed — do not reintroduce
- Echo Pair (linked arrows) — removed completely at owner's direction.
- Fancy 3D / neon / floating-island art direction.
- All-levels-unlocked testing mode (replaced by real locking).

## Identity
- Name: **Free the Arrows** (owner chose it knowing a near-exact
  "Free the Arrows: Tap Puzzle" exists on Google Play; final store
  title/subtitle + legal check still required before publishing).
- Inspired by the arrow-escape genre, not a copy: original art, levels,
  UI. Fallback name if differentiation fails: Echo Arrows.
