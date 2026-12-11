import { useState, type FormEvent } from "react";
import { draftOf, type Draft } from "@/lib/timeflow";

export function QuickTimer({
  id,
  start,
  schedule,
}: {
  id: boolean;
  start: (draft: Draft) => void;
  schedule: () => void;
}) {
  const [values, setValues] = useState(["0", "25", "0"]);
  const [hours, minutes, seconds] = values.map(Number);
  const total = hours * 3600 + minutes * 60 + seconds;
  const labels = id
    ? ["Jam", "Menit", "Detik"]
    : ["Hours", "Minutes", "Seconds"];
  const limits = [24, 59, 59];
  const valid =
    total > 0 &&
    total <= 86400 &&
    values.every((value, index) => {
      const number = Number(value);
      return Number.isInteger(number) && number >= 0 && number <= limits[index];
    });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid) return;
    start({
      ...draftOf(),
      name: "Timer",
      blocks: [
        { name: "Timer", minutes: hours * 60 + minutes, seconds, category: "Work" },
      ],
    });
  }
  return (
    <form className="form-stack quick-timer" onSubmit={submit}>
      <div className="timer-fields">
        {labels.map((label, index) => (
          <label key={label}>
            {label}
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={limits[index]}
              value={values[index]}
              onChange={(event) =>
                setValues(values.map((value, i) => i === index ? event.target.value : value))
              }
            />
          </label>
        ))}
      </div>
      {total > 86400 && (
        <p role="alert">{id ? "Maksimum 24 jam." : "Maximum 24 hours."}</p>
      )}
      <button className="primary" disabled={!valid} type="submit">
        {id ? "Mulai timer" : "Start timer"}
      </button>
      <button className="text-btn" type="button" onClick={schedule}>
        {id ? "Jadwal & Pomodoro" : "Schedule & Pomodoro"}
      </button>
    </form>
  );
}
