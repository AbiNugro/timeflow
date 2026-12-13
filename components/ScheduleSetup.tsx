import { useState, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { draftOf, duration, maxScheduleBlocks, pomodoroBlocks, totalSeconds, type Routine } from "@/lib/timeflow";
import { PomodoroForm } from "./PomodoroForm";
import { QuickTimer } from "./QuickTimer";

export function ScheduleSetup({
  id,
  start,
  recent,
  replay,
  prepareCustom,
  custom,
}: {
  id: boolean;
  start: (routine: Routine) => void;
  recent?: Routine;
  replay: (routine: Routine) => void;
  prepareCustom: () => void;
  custom: ReactNode;
}) {
  const [selection, setMode] = useState<"timer" | "pomodoro" | "custom">();
  const mode = selection ?? "timer";
  return (
    <div className="form-stack setup-form" data-selection={selection}>
      <fieldset className="setup-modes">
        <legend className="sr-only">{id ? "Jenis jadwal" : "Schedule type"}</legend>
        {([
          ["timer", "Timer"],
          ["pomodoro", "Pomodoro"],
          ["custom", id ? "Kustom" : "Custom"],
        ] as const).map(([value, label]) => (
          <label key={value}>
            <input
              className="sr-only"
              type="radio"
              name="schedule-type"
              checked={mode === value}
              onChange={() => {
                if (value === "custom") prepareCustom();
                setMode(value);
              }}
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      <div hidden={mode !== "timer"}>
        <QuickTimer id={id} start={start} />
      </div>
      <div hidden={mode !== "pomodoro"}>
        <PomodoroForm
          id={id}
          maxRounds={Math.floor(maxScheduleBlocks / 2)}
          action={id ? "Mulai Pomodoro" : "Start Pomodoro"}
          onSubmit={({ name, focus, rest }, rounds) =>
            start({ ...draftOf(), name, blocks: pomodoroBlocks(focus, rest, rounds) })
          }
        />
      </div>
      {mode === "custom" && custom}
      {recent && mode === "timer" && (
        <div className="recent-schedule">
          <div>
            <p>{id ? "Terakhir dipakai" : "Last used"}</p>
            <strong>{recent.name}</strong>
            <p>{duration(totalSeconds(recent))}</p>
          </div>
          <button type="button" className="secondary" onClick={() => replay(recent)}>
            <RotateCcw size={14} /> {id ? "Pakai lagi" : "Use again"}
          </button>
        </div>
      )}
    </div>
  );
}
