import { useState, type ReactNode } from "react";
import { draftOf, maxScheduleBlocks, pomodoroBlocks, type Draft } from "@/lib/timeflow";
import { PomodoroForm } from "./PomodoroForm";
import { QuickTimer } from "./QuickTimer";

export function ScheduleSetup({
  id,
  start,
  sound,
  toggleSound,
  prepareCustom,
  custom,
}: {
  id: boolean;
  start: (draft: Draft) => void;
  sound: boolean;
  toggleSound: () => void;
  prepareCustom: () => void;
  custom: ReactNode;
}) {
  const [mode, setMode] = useState<"timer" | "pomodoro" | "custom">("timer");
  return (
    <div className="form-stack setup-form">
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
      <label className="switch-row">
        {id ? "Suara alarm" : "Alarm sound"}
        <input type="checkbox" checked={sound} onChange={toggleSound} />
      </label>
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
    </div>
  );
}
