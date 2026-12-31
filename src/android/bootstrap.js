// Android only. Capacitor injects its plugin bridge before the first script.
// Restore one consistent profile only if WebView storage has been cleared.
async function bootAndroid(start) {
  const plugins = window.Capacitor?.Plugins;
  const preferences = plugins?.Preferences;
  const key = "game-profile-v1";
  const gameKeys = () => Object.keys(localStorage).filter(k => k.startsWith("fta_"));
  if (preferences) {
    try {
      if (!gameKeys().length) {
        const { value } = await preferences.get({ key });
        for (const [name, data] of Object.entries(JSON.parse(value || "{}"))) {
          if (name.startsWith("fta_") && typeof data === "string") localStorage.setItem(name, data);
        }
      }
    } catch (error) {
      console.warn("Could not restore Android save", error);
    }
  }

  // Coalesce synchronous changes (especially a reset) and serialize writes.
  let queued = false;
  let pending = Promise.resolve();
  function backup() {
    if (!preferences || queued) return;
    queued = true;
    pending = pending.then(async () => {
      queued = false;
      const data = Object.fromEntries(gameKeys().map(k => [k, localStorage.getItem(k)]));
      await preferences.set({ key, value: JSON.stringify(data) });
    }).catch(error => console.warn("Could not back up Android save", error));
  }
  start(plugins, backup);
}
