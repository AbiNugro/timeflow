const tones = new Map([
  ["Soft Chime", [660, 880]], ["Digital Bell", [740, 988]],
  ["Gentle Beep", [520]], ["Zen Bell", [392, 588]],
]);

async function ring({ finish, volume }) {
  if (!(await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] })).length) {
    await chrome.offscreen.createDocument({
      url: "sound.html", reasons: ["AUDIO_PLAYBACK"],
      justification: "Play TimeFlow alarms after the tab closes",
    });
  }
  await chrome.runtime.sendMessage({ notes: tones.get(finish), volume });
}

// Serialize tab updates and alarm callbacks, including simultaneous deadlines.
let queue = Promise.resolve();
function reconcile(update) {
  const task = queue.then(async () => {
    const { schedule = {} } = await chrome.storage.local.get("schedule");
    const now = Date.now();
    let due = false;
    for (const key of ["alarm", "timer"]) {
      const previous = schedule[key];
      if (previous <= now && now - previous < 60000) due = true;
      const next = update ? update[key] : previous;
      if (Number.isSafeInteger(next) && next > now && next < 8e15 &&
          (!update || (tones.has(update.finish) && update.volume > 0 && update.volume <= 100))) {
        if ((await chrome.alarms.get(key))?.scheduledTime !== next) {
          await chrome.alarms.create(key, { when: next });
        }
        schedule[key] = next;
      } else {
        await chrome.alarms.clear(key);
        delete schedule[key];
      }
    }
    if (due) await ring(schedule);
    if (update) {
      schedule.finish = update.finish;
      schedule.volume = Number(update.volume);
    }
    await chrome.storage.local.set({ schedule });
  });
  queue = task.catch(console.error);
  return task;
}
chrome.runtime.onMessage.addListener((update, sender, reply) => {
  if (!sender.tab || sender.origin !== TIMEFLOW_ORIGIN) return;
  reconcile(update).then(() => reply(true), () => reply(false));
  return true;
});
chrome.alarms.onAlarm.addListener(() => reconcile());
chrome.runtime.onStartup.addListener(() => reconcile());
