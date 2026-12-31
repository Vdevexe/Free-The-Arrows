# Free the Arrows

<p align="center"><img src="public/assets/logo/logo.svg" alt="Free the Arrows logo" width="160"></p>

Original arrow-escape puzzle game for web and Android (Capacitor 8).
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

Web builds run offline with Node 20 or later and require no packages.

```sh
npm run dev            # build + local dev server on http://localhost:5173
npm run build          # -> dist/index.html + dist/assets/sounds/
npm test               # unit tests (solver, progression, streak, settings)
npm run validate-levels  # decode + validate + solve all 1,000 levels
npm run smoke          # build + execute bundle against a DOM stub
npm run check          # all of the above
```

`dist/index.html` is a single self-contained file (levels inlined);
sounds are copied alongside it. The Android build uses a separate
output folder so native code stays out of web releases.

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

## Android test build

Use Node 24, JDK 21, Android SDK platform 36 and build tools 35.0.0.
Set ANDROID_HOME to your SDK directory or configure Android Studio.
The application ID is `com.vdevexe.freethearrows`. Use an updated Android
System WebView. This build ships the game locally and has no advertising SDK.

```sh
npm ci
npm run check
npm run android:test
npm run android:sync
cd android
./gradlew assembleDebug
```

On Windows use `.\gradlew.bat assembleDebug`. The installable file is
`android/app/build/outputs/apk/debug/app-debug.apk`. To open the synced
project in Android Studio, run `npm run android:open` from the repo root.
Repeat the sync after edits. The Android build reads `dist-android/`,
while web publishing continues to use `dist/`.

GitHub Actions builds a debug APK for pull requests targeting main, pushes
to main and manual runs. Download the run artifact and extract the APK.
Debug certificates can differ across builds. Android requires matching
signatures for updates. Uninstalling can erase saves, so use a test device
or a consistent development key. Keep signing keys outside this repository.

### Device checks before release

- Launch in airplane mode, clear Level 1, force-stop, and reopen to check stars.
- Resume a Daily attempt after a restart. Browser and app saves are separate.
- Check Back from Settings, Levels, results, a board, and Home.
- Check cutouts, swipe navigation, rotation, pinch zoom and vibration on/off.
- Background and resume during play. Verify audio stops while backgrounded.
- Check a dense late level and reset on a disposable test profile.

The automated Android smoke test simulates the plugin bridge. It does not
verify Android rendering or hardware. The APK is for testing only.
