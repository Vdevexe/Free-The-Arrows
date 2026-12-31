// Runs in the game scope only in the Android build.
for (const operation of ["set", "remove"]) {
  const original = store[operation];
  store[operation] = (...args) => {
    original(...args);
    backup();
  };
}
backup();

function androidBack() {
  const visible = id => document.getElementById(id).classList.contains("show");
  if (visible("levelsOverlay")) return document.getElementById("levelsCloseBtn").click();
  if (visible("settingsOverlay")) return closeSettings();
  if (visible("howOverlay")) return closeHow();
  if (visible("homeOverlay")) return plugins.App.minimizeApp();
  if (animating) return;
  if (!endMode && !dailyMode && (removedStack.length || mistakes || hintsUsed) &&
      !window.confirm("Return home? This level will restart. Your earned stars are safe.")) return;
  clearGameRoute();
  loadLevel(Math.min(currentLevel(), TOTAL));
  renderHome();
  document.getElementById("homeOverlay").classList.add("show");
}

plugins?.App?.addListener("backButton", androidBack);
plugins?.App?.addListener("appStateChange", ({ isActive }) => {
  if (!isActive) {
    backup();
    stopMusic();
    audioCtx?.suspend().catch(() => {});
  } else {
    syncProfile();
    audioCtx?.resume().catch(() => {});
    if (musicStarted && musicOn) startMusic();
  }
});
