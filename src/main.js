/* Entry point: importing every module in dependency order starts the
   game (src/app/main.js runs the boot sequence). The zero-dependency
   build (tools/build.mjs) bundles these modules into dist/index.html. */
import "./utils/rng.js";
import "./game/solver.js";
import "./game/level-data.js";
import "./state/persistence.js";
import "./state/progression.js";
import "./state/streak.js";
import "./state/settings-store.js";
import "./state/game-state.js";
import "./ui/themes.js";
import "./game/session.js";
import "./game/renderer.js";
import "./game/animation.js";
import "./game/gameplay.js";
import "./ui/celebration.js";
import "./game/input.js";
import "./ui/controls.js";
import "./ui/levels.js";
import "./ui/home.js";
import "./audio/audio.js";
import "./ui/settings.js";
import "./app/main.js";
