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
      <fieldset className="pomodoro-patterns">
        <legend>{t("Pola fokus dan istirahat", "Focus and break pattern")}</legend>
        {pomodoroPresets.map(({ id: presetId, focus, rest }, index) => (
          <label key={presetId}>
            <input
              className="sr-only"
              type="radio"
              name="pomodoro-pattern"
              value={presetId}
              checked={pattern === index}
              onChange={() => setPattern(index)}
            />
            <span>
              <strong>{focus} {t("menit fokus", "min focus")}</strong>
              <small>{rest} {t("menit jeda", "min break")}</small>
            </span>
          </label>
        ))}
      </fieldset>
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
