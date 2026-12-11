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
export type Run = Routine & { start: number };
export type RecordEntry = Run & {
  stopped: number;
  status: "completed" | "cancelled";
};
export const maxScheduleBlocks = 200;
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
  sound: false,
  volume: 45,
  tone: "Soft Chime",
  finish: "Zen Bell",
  startSound: true,
  awake: true,
  autoHide: true,
  hideCursor: true,
  reduced: false,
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
export function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes ? `${minutes} min${rest ? ` ${rest} s` : ""}` : `${rest} s`;
}
export function timeline(r: Run) {
  let time = r.start;
  return r.blocks.map((b, index) => {
    const start = time;
    time += blockSeconds(b) * 1000;
    return { ...b, index, start, end: time };
  });
}
export function position(r: Run, now: number) {
  const list = timeline(r);
  const active = list.find((b) => b.start <= now && now < b.end);
  return {
    active,
    next: list.find((b) => b.start > now),
    remaining: active ? active.end - now : 0,
    progress: active ? (now - active.start) / (active.end - active.start) : 0,
    done: now >= list[list.length - 1].end,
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
export function draftStart(d: Draft, now = Date.now()) {
  return d.immediate ? now : new Date(d.date + "T" + d.time).getTime();
}
export function dayProgress(now: number) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 1);
  return (now - start.getTime()) / (end.getTime() - start.getTime());
}
export function shortTime(ts: number, s: Settings) {
  return new Intl.DateTimeFormat(s.lang, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: s.hour12 ? "h12" : "h23",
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
export function parseData(raw: string): Data {
  const v = JSON.parse(raw);
  if (!object(v) || v.version !== 1 || !object(v.settings))
    throw Error("schema");
  const settings = { ...defaults, ...v.settings };
  for (const k of Object.keys(defaults) as (keyof Settings)[])
    if (typeof settings[k] !== typeof defaults[k]) throw Error("settings");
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
  if (
    v.run !== null &&
    (!object(v.run) || !validRoutine(v.run) || !stamp(v.run.start))
  )
    throw Error("schedule");
  if (
    !Array.isArray(v.history) ||
    !v.history.every(
      (r) =>
        validRoutine(r) &&
        stamp(r.start) &&
        stamp(r.stopped) &&
        ["completed", "cancelled"].includes(r.status),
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
  const r = data.run;
  return {
    ...data,
    run: null,
    history: [
      { ...r, status, stopped: Math.min(now, r.start + totalSeconds(r) * 1000) },
      ...data.history.filter((h) => h.id !== r.id),
    ],
  };
}
