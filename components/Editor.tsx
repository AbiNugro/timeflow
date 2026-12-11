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
import { useClockTime } from "@/lib/use-clock-time";
import { PomodoroForm } from "./PomodoroForm";
import {
  defaultActivity,
  blockSeconds,
  duration,
  maxScheduleBlocks,
  pomodoroBlocks,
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
  const now = useClockTime();
  const list = now === null ? [] : timeline({ ...d, start: now });
  const valid = (fn: () => void) => {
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
      )
    ) {
      setError(
        t(
          "Isi nama jadwal serta nama dan durasi setiap aktivitas (maksimum 24 jam).",
          "Enter a schedule name and a name and duration (up to 24 hours) for every activity.",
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
              placeholder={t("Mis. Baca materi", "e.g. Read notes")}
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
          </div>
          <details className="editor-extra activity-options">
            <summary>{t("Opsi aktivitas", "Activity options")}</summary>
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
          </details>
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
      <details className="editor-extra">
        <summary>{t("Tambahkan putaran Pomodoro", "Add Pomodoro rounds")}</summary>
        <PomodoroForm
          id={id}
          maxRounds={maxRounds}
          action={t("Tambah Pomodoro", "Add Pomodoro")}
          variant="secondary"
          onSubmit={({ name, focus, rest }, rounds) =>
            patch({
              name: d.name.trim() ? d.name : name,
              blocks: [...activities, ...pomodoroBlocks(focus, rest, rounds)],
            })
          }
        />
      </details>
      {end && (
        <button className="text-btn danger" onClick={end}>
          {t("Batalkan jadwal", "Cancel schedule")}
        </button>
      )}
      <details className="editor-extra">
        <summary>{t("Opsi draf dan template", "Draft and template options")}</summary>
        <div className="wrap">
          <button className="secondary" onClick={() => valid(save)}>
            {t("Simpan draft", "Save draft")}
          </button>
          <button className="secondary" onClick={() => valid(template)}>
            <Bookmark size={15} />
            {t("Simpan template", "Save template")}
          </button>
          <button className="text-btn" onClick={clear}>
            {t("Hapus draft", "Delete draft")}
          </button>
        </div>
      </details>
      <div className="editor-submit">
        <p>
          {d.blocks.length} {t("aktivitas", "activities")} · {duration(totalSeconds(d))} ·{" "}
          {t("Perkiraan selesai", "Estimated end")}{" "}
          {list.length ? shortTime(list[list.length - 1].end, s) : "—"}
        </p>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary" onClick={() => valid(start)}>
          <Play size={15} />
          {t("Mulai jadwal", "Start schedule")}
        </button>
      </div>
    </div>
  );
}
