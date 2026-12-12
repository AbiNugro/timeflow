export type Block = {
  name: string;
  minutes: number;
  seconds?: number;
  category: string;
};
export type Routine = { id: string; name: string; blocks: Block[] };
export type Draft = Routine & {
  date: string;
  time: string;
  immediate: boolean;
};
type Pause = { at: number; duration?: number };
export type Run = Routine & { start: number; pauses?: Pause[] };
export type RecordEntry = Run & {
  stopped: number;
  status: "completed" | "cancelled";
};
export const maxScheduleBlocks = 200;
export const prayerCityIdPattern = /^[a-f0-9]{32}$/;
export const defaults = {
  lang: "id",
  theme: "black",
  size: "normal",
  font: "sans",
  brightness: 100,
  percentage: true,
  date: true,
  progress: true,
  upcoming: true,
  hour12: false,
  dateStyle: "long",
  sound: true,
  volume: 45,
  tone: "Soft Chime",
  finish: "Zen Bell",
  startSound: true,
  awake: true,
  autoHide: true,
  hideCursor: true,
  reduced: false,
  prayerCity: "",
};
export type Settings = typeof defaults;
export type Data = {
  version: 1;
  settings: Settings;
  templates: Routine[];
  draft: Draft | null;
  run: Run | null;
  history: RecordEntry[];
};
const study = (name: string, minutes: number, category = "Study"): Block => ({
  name,
  minutes,
  category,
});
export const defaultActivity: Readonly<Block> = study("", 25, "Work");
export const presets: Routine[] = [
  {
    id: "deep",
    name: "Deep Study",
    blocks: [
      study("Study Session 1", 50),
      study("Break", 10, "Break"),
      study("Study Session 2", 50),
      study("Review", 10),
    ],
  },
  {
    id: "balanced",
    name: "Balanced Study",
    blocks: [
      study("Study Session 1", 25),
      study("Break", 5, "Break"),
      study("Study Session 2", 25),
      study("Break", 5, "Break"),
    ],
  },
];
export function pomodoroBlocks(focus: number, rest: number, rounds: number) {
  return Array.from({ length: rounds }).flatMap((_, index) => [
    study(`Focus ${index + 1}`, focus, "Work"),
    study("Break", rest, "Break"),
  ]);
}
export const pomodoroPresets = [
  [25, 5],
  [50, 10],
].map(([focus, rest]) => ({
  id: `pomodoro-${focus}-${rest}`,
  name: `Pomodoro ${focus}/${rest}`,
  focus,
  rest,
  blocks: pomodoroBlocks(focus, rest, 2),
}));
export const initial: Data = {
  version: 1,
  settings: defaults,
  templates: presets,
  draft: null,
  run: null,
  history: [],
};
export const blockSeconds = (b: Block) => b.minutes * 60 + (b.seconds ?? 0);
export const totalSeconds = (r: Routine) =>
  r.blocks.reduce((sum, b) => sum + blockSeconds(b), 0);
export function pausedAt(r: Run) {
  const last = r.pauses?.at(-1);
  return last?.duration === undefined ? last?.at : undefined;
}
export function scheduleEnd(r: Run) {
  const pauseDuration = r.pauses?.reduce((ms, p) => ms + (p.duration ?? 0), 0) ?? 0;
  return r.start + totalSeconds(r) * 1000 + pauseDuration;
}
export function toggleRunPause(r: Run, now: number): Run {
  const at = pausedAt(r);
  const pauses = r.pauses ?? [];
  if (at !== undefined) {
    return { ...r, pauses: [...pauses.slice(0, -1), { at, duration: Math.max(0, now - at) }] };
  }
  if (now < r.start || now >= scheduleEnd(r)) return r;
  return { ...r, pauses: [...pauses, { at: now }] };
}
export function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes ? `${minutes} min${rest ? ` ${rest} s` : ""}` : `${rest} s`;
}
export function timeline(r: Run) {
  let time = r.start;
  const pauses = r.pauses ?? [];
  let pauseIndex = 0;
  return r.blocks.map((b, index) => {
    const start = time;
    time += blockSeconds(b) * 1000;
    while (pauses[pauseIndex] && pauses[pauseIndex].at < time) {
      time += pauses[pauseIndex].duration ?? 0;
      pauseIndex++;
    }
    return { ...b, index, start, end: time };
  });
}
export function blockElapsed(r: Run, b: { start: number; end: number }, now: number) {
  const elapsedUntil = Math.min(now, b.end);
  const pauseDuration = r.pauses?.reduce((ms, pause) => {
    const start = Math.max(b.start, pause.at);
    const end = Math.min(elapsedUntil, pause.at + (pause.duration ?? 0));
    return ms + Math.max(0, end - start);
  }, 0) ?? 0;
  return Math.max(0, elapsedUntil - b.start - pauseDuration);
}
export function position(r: Run, now: number) {
  const effectiveNow = pausedAt(r) ?? now;
  const list = timeline(r);
  const active = list.find((b) => b.start <= effectiveNow && effectiveNow < b.end);
  const length = active ? blockSeconds(active) * 1000 : 0;
  const elapsed = active ? blockElapsed(r, active, effectiveNow) : 0;
  return {
    active,
    next: list.find((b) => b.start > effectiveNow),
    remaining: length - elapsed,
    progress: length ? elapsed / length : 0,
    done: effectiveNow >= list[list.length - 1].end,
  };
}
export function dateInput(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function draftOf(r?: Routine): Draft {
  const d = new Date();
  return {
    id: crypto.randomUUID(),
    name: r?.name ?? "",
    blocks: r ? structuredClone(r.blocks) : [{ ...defaultActivity }],
    date: dateInput(d),
    time: d.toTimeString().slice(0, 5),
    immediate: true,
  };
}
export function dayProgress(now: number) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 1);
  return (now - start.getTime()) / (end.getTime() - start.getTime());
}
export function shortTime(ts: number, s: Settings, timeZone?: string) {
  return new Intl.DateTimeFormat(s.lang, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: s.hour12 ? "h12" : "h23",
    timeZone,
  })
    .format(ts)
    .replace(/\./g, ":");
}
const object = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v);
const string = (v: unknown): v is string =>
  typeof v === "string" && v.length <= 500;
const stamp = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 8e15;
function validRoutine(v: unknown, draft = false): boolean {
  return (
    object(v) &&
    string(v.id) &&
    !!v.id &&
    string(v.name) &&
    (draft || !!v.name.trim()) &&
    Array.isArray(v.blocks) &&
    v.blocks.length <= maxScheduleBlocks &&
    (draft || v.blocks.length > 0) &&
    v.blocks.every(
      (b) =>
        object(b) &&
        string(b.name) &&
        (draft || !!b.name.trim()) &&
        string(b.category) &&
        Number.isInteger(b.minutes) &&
        Number(b.minutes) >= 0 &&
        (b.seconds === undefined ||
          (Number.isInteger(b.seconds) &&
            Number(b.seconds) >= 0 &&
            Number(b.seconds) < 60)) &&
        Number(b.minutes) * 60 + Number(b.seconds ?? 0) <= 86400 &&
        (draft || Number(b.minutes) * 60 + Number(b.seconds ?? 0) > 0),
    )
  );
}
function validRun(v: unknown): v is Run {
  if (!object(v) || !validRoutine(v) || !stamp(v.start)) return false;
  const pauses = v.pauses;
  if (pauses === undefined) return true;
  if (!Array.isArray(pauses)) return false;
  let nextPause = v.start;
  let end = v.start + (v.blocks as Block[]).reduce((ms, block) => ms + blockSeconds(block) * 1000, 0);
  return pauses.every((pause: unknown, index) => {
    if (!object(pause) || !stamp(pause.at) || pause.at < nextPause || pause.at >= end)
      return false;
    if (pause.duration === undefined) return index === pauses.length - 1;
    if (!stamp(pause.duration) || pause.duration < 0) return false;
    nextPause = pause.at + pause.duration;
    end += pause.duration;
    return stamp(end);
  });
}
export function parseData(raw: string): Data {
  const v = JSON.parse(raw);
  if (!object(v) || v.version !== 1 || !object(v.settings))
    throw Error("schema");
  const settings = { ...defaults, ...v.settings };
  for (const k of Object.keys(defaults) as (keyof Settings)[])
    if (typeof settings[k] !== typeof defaults[k]) throw Error("settings");
  if (settings.prayerCity && !prayerCityIdPattern.test(settings.prayerCity)) throw Error("settings");
  for (const [key, values] of Object.entries({
    lang: ["id", "en"],
    theme: ["black", "gray"],
    size: ["small", "normal", "large"],
    font: ["sans", "mono"],
    dateStyle: ["long", "short"],
    tone: tones,
    finish: tones,
  }))
    if (!values.includes(settings[key as keyof Settings] as string))
      throw Error("settings");
  if (
    settings.volume < 0 ||
    settings.volume > 100 ||
    settings.brightness < 40 ||
    settings.brightness > 100
  )
    throw Error("range");
  if (
    !Array.isArray(v.templates) ||
    !v.templates.every((r) => validRoutine(r)) ||
    new Set(v.templates.map((r) => r.id)).size !== v.templates.length
  )
    throw Error("templates");
  if (
    v.draft !== null &&
    (!object(v.draft) ||
      !validRoutine(v.draft, true) ||
      !string(v.draft.date) ||
      !string(v.draft.time) ||
      typeof v.draft.immediate !== "boolean")
  )
    throw Error("draft");
  if (v.run !== null && !validRun(v.run))
    throw Error("schedule");
  if (
    !Array.isArray(v.history) ||
    !v.history.every(
      (r) =>
        object(r) &&
        stamp(r.stopped) &&
        (r.status === "completed" || r.status === "cancelled") &&
        validRun(r) &&
        pausedAt(r) === undefined,
    ) ||
    new Set(v.history.map((r) => r.id)).size !== v.history.length
  )
    throw Error("history");
  return { ...v, settings } as Data;
}
export const tones = [
  "Soft Chime",
  "Digital Bell",
  "Gentle Beep",
  "Zen Bell",
  "Silent",
];
export function archive(
  data: Data,
  status: RecordEntry["status"],
  now: number,
): Data {
  if (!data.run) return data;
  const r = pausedAt(data.run) === undefined ? data.run : toggleRunPause(data.run, now);
  return {
    ...data,
    run: null,
    history: [
      { ...r, status, stopped: Math.min(now, scheduleEnd(r)) },
      ...data.history.filter((h) => h.id !== r.id),
    ],
  };
}
