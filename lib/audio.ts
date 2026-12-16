import type { Settings } from "./timeflow";
type ChimeLevel = "normal" | "ending";
let ctx: AudioContext | undefined;
let lastNotification: string | undefined;
export async function unlock() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== "running") await ctx.resume();
  } catch {}
}
export function chime(s: Settings, tone = s.tone, level: ChimeLevel = "normal") {
  const audio = ctx;
  if (!audio || audio.state !== "running" || tone === "Silent" || !s.volume)
    return;
  const ending = level === "ending";
  const peakGain = (s.volume / 100) * (ending ? 0.48 : 0.08);
  const notes =
    (
      {
        "Soft Chime": [660, 880],
        "Digital Bell": [740, 988],
        "Gentle Beep": [520],
        "Zen Bell": [392, 588],
      } as Record<string, number[]>
    )[tone] || [];
  const start = audio.currentTime;
  for (const delay of ending ? [0, 1, 2] : [0]) {
    notes.forEach((frequency, index) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const at = start + delay + index * 0.14;
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(
        Math.max(0.001, peakGain),
        at + 0.025,
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.85);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(at);
      osc.stop(at + 0.88);
    });
  }
}
export async function previewChime(s: Settings) {
  if (!s.volume || s.tone === "Silent") return "silent";
  await unlock();
  if (ctx?.state !== "running") return "unavailable";
  chime(s, s.tone, "ending");
  return "played";
}
export async function notify(
  id: string,
  s: Settings,
  tone: string,
  level: ChimeLevel = "normal",
) {
  if (!s.sound || !s.volume || tone === "Silent") return;
  if ((id.startsWith("alarm:") || id.endsWith(":done")) &&
      document.documentElement.dataset.timeflowConnected) return;
  const requestedAt = performance.now();
  if (ctx?.state !== "running") await unlock();
  const play = () => {
    if (
      ctx?.state !== "running" ||
      lastNotification === id ||
      performance.now() - requestedAt > 1800
    ) return;
    try {
      if (localStorage.getItem("timeflow:notification") === id) return;
      localStorage.setItem("timeflow:notification", id);
    } catch {}
    lastNotification = id;
    chime(s, tone, level);
  };
  if (navigator.locks) await navigator.locks.request("timeflow-audio", play);
  else play();
}
