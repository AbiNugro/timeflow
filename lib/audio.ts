import type { Settings } from "./timeflow";
type ChimeLevel = "normal" | "ending";
let ctx: AudioContext | undefined;
export function unlock() {
  try {
    ctx ??= new AudioContext();
    void ctx.resume().catch(() => {});
  } catch {}
}
export function chime(s: Settings, tone = s.tone, level: ChimeLevel = "normal") {
  if (!ctx || ctx.state !== "running" || tone === "Silent" || !s.volume) return;
  const peakGain = (s.volume / 100) * (level === "ending" ? 0.24 : 0.08);
  const notes =
    (
      {
        "Soft Chime": [660, 880],
        "Digital Bell": [740, 988],
        "Gentle Beep": [520],
        "Zen Bell": [392, 588],
      } as Record<string, number[]>
    )[tone] || [];
  notes.forEach((f, i) => {
    const osc = ctx!.createOscillator(),
      gain = ctx!.createGain(),
      at = ctx!.currentTime + i * 0.14;
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.001, peakGain),
      at + 0.025,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.85);
    osc.connect(gain);
    gain.connect(ctx!.destination);
    osc.start(at);
    osc.stop(at + 0.88);
  });
}
export async function notify(
  id: string,
  s: Settings,
  tone: string,
  level: ChimeLevel = "normal",
) {
  if (!s.sound || ctx?.state !== "running") return;
  const play = () => {
    try {
      if (localStorage.getItem("timeflow:notification") === id) return;
      localStorage.setItem("timeflow:notification", id);
    } catch {}
    chime(s, tone, level);
  };
  if (navigator.locks) await navigator.locks.request("timeflow-audio", play);
  else play();
}
