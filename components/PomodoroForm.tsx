import { useState, type FormEvent } from "react";
import { pomodoroPresets } from "@/lib/timeflow";

type Preset = (typeof pomodoroPresets)[number];

export function PomodoroForm({
  id,
  maxRounds,
  action,
  variant = "primary",
  onSubmit,
}: {
  id: boolean;
  maxRounds: number;
  action: string;
  variant?: "primary" | "secondary";
  onSubmit: (preset: Preset, rounds: number) => void;
}) {
  const t = (a: string, b: string) => (id ? a : b);
  const [pattern, setPattern] = useState(0);
  const [roundsInput, setRoundsInput] = useState(String(Math.min(2, maxRounds) || 1));
  const preset = pomodoroPresets[pattern];
  const rounds = Number(roundsInput);
  const valid = Number.isInteger(rounds) && rounds >= 1 && rounds <= maxRounds;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (valid) onSubmit(preset, rounds);
  }
  return (
    <form className="form-stack pomodoro-form" onSubmit={submit}>
      <label>
        {t("Pola fokus dan istirahat", "Focus and break pattern")}
        <select value={pattern} onChange={(event) => setPattern(Number(event.target.value))}>
          {pomodoroPresets.map(({ id: presetId, focus, rest }, index) => (
            <option key={presetId} value={index}>
              {t(`${focus} menit fokus / ${rest} menit jeda`, `${focus} min focus / ${rest} min break`)}
            </option>
          ))}
        </select>
      </label>
      <div className="pomodoro-rounds">
        <label>
          {t("Jumlah putaran", "Number of rounds")}
          <input
            type="number"
            min={1}
            max={maxRounds}
            inputMode="numeric"
            value={roundsInput}
            disabled={maxRounds === 0}
            onChange={(event) => setRoundsInput(event.target.value)}
          />
        </label>
        {valid && <p>Total {rounds * (preset.focus + preset.rest)} {t("menit", "min")}</p>}
      </div>
      {!valid && (
        <p role="alert">
          {maxRounds === 0
            ? t("Tidak cukup ruang untuk satu putaran.", "The schedule has no room for another round.")
            : t(`Masukkan 1–${maxRounds} putaran.`, `Enter 1–${maxRounds} rounds.`)}
        </p>
      )}
      <button className={variant} type="submit" disabled={!valid}>{action}</button>
    </form>
  );
}
