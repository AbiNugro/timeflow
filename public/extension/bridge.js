if (location.origin === TIMEFLOW_ORIGIN) {
  const sync = async () => {
    const root = document.documentElement;
    const raw = root.dataset.timeflowSchedule;
    if (!raw) return;
    try {
      const saved = await chrome.runtime.sendMessage(JSON.parse(raw));
      if (saved && raw === root.dataset.timeflowSchedule) {
        root.dataset.timeflowConnected = "true";
      }
    } catch {
      delete root.dataset.timeflowConnected;
    }
  };
  window.addEventListener("timeflow:sync", sync);
  sync();
}
