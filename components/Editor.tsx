import {
  Plus,
  Copy,
  Trash2,
  ChevronUp,
  ChevronDown,
  Play,
  Bookmark,
} from "lucide-react";
import { useState } from "react";
import {
  defaultActivity,
  blockSeconds,
  duration,
  draftStart,
  maxScheduleBlocks,
  pomodoroBlocks,
  pomodoroPresets,
  shortTime,
  totalSeconds,
  timeline,
  type Draft,
  type Settings,
  type Block,
} from "@/lib/timeflow";
type Props = {
  d: Draft;
  s: Settings;
  set: (d: Draft) => void;
  start: () => void;
  save: () => void;
  template: () => void;
  end?: () => void;
  clear: () => void;
};
export function Editor({
  d,
  s,
  set,
  start,
  save,
  template,
  end,
  clear,
}: Props) {
  const id = s.lang === "id",
    t = (a: string, b: string) => (id ? a : b);
  const [error, setError] = useState("");
  const [pattern, setPattern] = useState(0);
  const [roundsInput, setRoundsInput] = useState("2");
  const patch = (v: Partial<Draft>) => {
    setError("");
    set({ ...d, ...v });
  };
  const block = (i: number, v: Partial<Block>) =>
    patch({ blocks: d.blocks.map((b, j) => (j === i ? { ...b, ...v } : b)) });
  const move = (i: number, n: number) => {
    const list = [...d.blocks];
    [list[i], list[n]] = [list[n], list[i]];
    patch({ blocks: list });
  };
  const [firstActivity] = d.blocks;
  const hasOnlyStarterActivity =
    d.blocks.length === 1 &&
    firstActivity.name === defaultActivity.name &&
    firstActivity.minutes === defaultActivity.minutes &&
    !firstActivity.seconds &&
    firstActivity.category === defaultActivity.category;
  const activities = hasOnlyStarterActivity ? [] : d.blocks;
  const maxRounds = Math.floor((maxScheduleBlocks - activities.length) / 2);
  const rounds = Number(roundsInput);
  const validRounds =
    Number.isInteger(rounds) && rounds >= 1 && rounds <= maxRounds;
  const addPomodoro = () => {
    if (!validRounds) return;
    const preset = pomodoroPresets[pattern];
    patch({
      name: d.name.trim() ? d.name : preset.name,
      blocks: [
        ...activities,
        ...pomodoroBlocks(preset.focus, preset.rest, rounds),
      ],
    });
  };
  const [previewTime] = useState(() => Date.now());
  const ts = draftStart(d, previewTime),
    list = Number.isFinite(ts) ? timeline({ ...d, start: ts }) : [];
  const valid = (fn: () => void, startCheck?: number) => {
    if (
      !d.name.trim() ||
      !d.blocks.length ||
      d.blocks.some(
        (b) =>
          !b.name.trim() ||
          !Number.isInteger(b.minutes) ||
          b.minutes < 0 ||
          blockSeconds(b) <= 0 ||
          blockSeconds(b) > 86400,
      ) ||
      !Number.isFinite(ts)
    ) {
      setError(
        t(
          "Isi nama jadwal, waktu mulai, serta nama dan durasi setiap aktivitas (maksimum 24 jam).",
          "Enter a schedule name, start time, and a name and duration (up to 24 hours) for every activity.",
        ),
      );
      return;
    }
    if (
      startCheck !== undefined &&
      !d.immediate &&
      ts + totalSeconds(d) * 1000 <= startCheck
    ) {
      setError(
        t(
          "Pilih waktu mulai yang belum melewati akhir jadwal.",
          "Choose a time that leaves at least one unfinished activity.",
        ),
      );
      return;
    }
    fn();
  };
  return (
    <div className="form-stack">
      <label>
        {t("Nama jadwal", "Schedule name")}
        <input
          maxLength={150}
          value={d.name}
          placeholder={t("Mis. Belajar pagi", "e.g. Morning study")}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={d.immediate}
          onChange={(e) => patch({ immediate: e.target.checked })}
        />
        {t("Mulai sekarang", "Start now")}
      </label>
      {!d.immediate && (
        <div className="field-row">
          <label>
            {t("Tanggal", "Date")}
            <input
              type="date"
              value={d.date}
              onChange={(e) => patch({ date: e.target.value })}
            />
          </label>
          <label>
            {t("Mulai", "Start")}
            <input
              type="time"
              value={d.time}
              onChange={(e) => patch({ time: e.target.value })}
            />
          </label>
        </div>
      )}
      <fieldset className="pomodoro-builder">
        <legend>Pomodoro</legend>
        <div className="field-row">
          <label>
            {t("Pola", "Pattern")}
            <select
              value={pattern}
              onChange={(e) => setPattern(Number(e.target.value))}
            >
              {pomodoroPresets.map((preset, index) => (
                <option key={preset.id} value={index}>
                  {preset.focus}/{preset.rest} min
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Jumlah putaran", "Number of rounds")}
            <input
              type="number"
              min={1}
              max={maxRounds}
              value={roundsInput}
              disabled={maxRounds < 1}
              onChange={(e) => setRoundsInput(e.target.value)}
            />
          </label>
        </div>
        {!validRounds && (
          <p>
            {maxRounds < 1
              ? t(
                  "Tidak cukup ruang untuk satu putaran.",
                  "The schedule has no room for another round.",
                )
              : t(
                  `Masukkan 1–${maxRounds} putaran.`,
                  `Enter 1–${maxRounds} rounds.`,
                )}
          </p>
        )}
        <button
          className="secondary"
          disabled={!validRounds}
          onClick={addPomodoro}
        >
          <Plus size={16} />
          {t("Tambah Pomodoro", "Add Pomodoro")}
        </button>
      </fieldset>
      <h3>{t("Aktivitas", "Activities")}</h3>
      {d.blocks.map((b, i) => (
        <fieldset key={i}>
          <legend>
            {String(i + 1).padStart(2, "0")} ·{" "}
            {list[i]
              ? shortTime(list[i].start, s) + " – " + shortTime(list[i].end, s)
              : "—"}
          </legend>
          <label>
            {t("Nama aktivitas", "Activity name")}
            <input
              maxLength={150}
              value={b.name}
              onChange={(e) => block(i, { name: e.target.value })}
            />
          </label>
          <div className="field-row">
            <label>
              {t("Durasi (menit)", "Duration (minutes)")}
              <input
                type="number"
                min={b.seconds === undefined ? 1 : 0}
                max={1440}
                value={b.minutes || ""}
                onChange={(e) =>
                  block(i, {
                    minutes: Math.max(
                      0,
                      Math.min(1440, Math.trunc(Number(e.target.value) || 0)),
                    ),
                  })
                }
              />
            </label>
            {b.seconds !== undefined && (
              <label>
                {t("Detik", "Seconds")}
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={b.seconds}
                  onChange={(e) => block(i, {
                    seconds: Math.max(0, Math.min(59, Math.trunc(Number(e.target.value) || 0))),
                  })}
                />
              </label>
            )}
            <label>
              {t("Kategori", "Category")}
              <select
                value={b.category}
                onChange={(e) => block(i, { category: e.target.value })}
              >
                {[
                  "",
                  "Study",
                  "Work",
                  "Break",
                  "Exercise",
                  "Personal",
                  "Other",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="tool-row">
            {[
              [ChevronUp, t("Naik", "Move up"), () => move(i, i - 1), i === 0],
              [
                ChevronDown,
                t("Turun", "Move down"),
                () => move(i, i + 1),
                i === d.blocks.length - 1,
              ],
              [
                Copy,
                t("Duplikasi", "Duplicate"),
                () =>
                  patch({
                    blocks: [
                      ...d.blocks.slice(0, i + 1),
                      { ...b },
                      ...d.blocks.slice(i + 1),
                    ],
                  }),
                d.blocks.length >= maxScheduleBlocks,
              ],
              [
                Trash2,
                t("Hapus", "Remove"),
                () => patch({ blocks: d.blocks.filter((_, j) => j !== i) }),
                false,
              ],
            ].map(([Icon, label, action, disabled]) => {
              const I = Icon as typeof Copy;
              return (
                <button
                  key={String(label)}
                  className="icon"
                  title={String(label)}
                  aria-label={String(label)}
                  disabled={Boolean(disabled)}
                  onClick={action as () => void}
                >
                  <I size={16} />
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <button
        className="secondary"
        disabled={d.blocks.length >= maxScheduleBlocks}
        onClick={() =>
          patch({
            blocks: [...d.blocks, { name: "", minutes: 25, category: "" }],
          })
        }
      >
        <Plus size={16} />
        {t("Tambah aktivitas", "Add activity")}
      </button>
      <p>
        {d.blocks.length} {t("aktivitas", "activities")} · {duration(totalSeconds(d))} ·{" "}
        {t("Selesai", "Ends")}{" "}
        {list.length ? shortTime(list[list.length - 1].end, s) : "—"}
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="wrap">
        <button className="primary" onClick={() => valid(start, Date.now())}>
          <Play size={15} />
          {t("Mulai jadwal", "Start schedule")}
        </button>
        <button className="secondary" onClick={() => valid(save)}>
          {t("Simpan draft", "Save draft")}
        </button>
        <button className="secondary" onClick={() => valid(template)}>
          <Bookmark size={15} />
          {t("Simpan template", "Save template")}
        </button>
      </div>
      <div className="wrap">
        <button className="text-btn" onClick={clear}>
          {t("Hapus draft", "Delete draft")}
        </button>
        {end && (
          <button className="text-btn danger" onClick={end}>
            {t("Batalkan jadwal", "Cancel schedule")}
          </button>
        )}
      </div>
    </div>
  );
}
