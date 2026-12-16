const audio = new AudioContext();
chrome.runtime.onMessage.addListener(({ notes, volume }, sender, reply) => {
  if (sender.tab || !notes) return;
  audio.resume().then(() => {
    const start = audio.currentTime;
    for (const delay of [0, 1, 2]) {
      notes.forEach((frequency, i) => {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        const at = start + delay + i * 0.14;
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(volume * 0.0048, at + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.85);
        osc.connect(gain).connect(audio.destination);
        osc.start(at);
        osc.stop(at + 0.88);
      });
    }
    reply({ played: Date.now(), state: audio.state });
  });
  return true;
});
