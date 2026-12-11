import { useState, type ReactNode } from "react";
import { RotateCcw, Volume2 } from "lucide-react";
import { draftOf, duration, maxScheduleBlocks, pomodoroBlocks, totalSeconds, type Routine } from "@/lib/timeflow";
import { PomodoroForm } from "./PomodoroForm";
import { QuickTimer } from "./QuickTimer";

export function ScheduleSetup({
  id,
  start,
  sound,
  toggleSound,
  testSound,
  recent,
  replay,
  prepareCustom,
  custom,
}: {
  id: boolean;
  start: (routine: Routine) => void;
  sound: boolean;
  toggleSound: () => void;
  testSound: () => Promise<"played" | "silent" | "unavailable">;
  recent?: Routine;
  replay: (routine: Routine) => void;
  prepareCustom: () => void;
  custom: ReactNode;
}) {
  const [mode, setMode] = useState<"timer" | "pomodoro" | "custom">("timer");
  const [soundFeedback, setSoundFeedback] = useState("");
  async function testAlarm() {
    setSoundFeedback("");
    const result = await testSound();
    const messages = id ? {
      played: "Suara uji diputar.",
      silent: "Periksa volume dan dering di Pengaturan.",
      unavailable: "Audio tidak tersedia di browser ini.",
    } : {
      played: "Playing the test sound.",
      silent: "Check the volume and chime in Settings.",
      unavailable: "Audio is unavailable in this browser.",
    };
    setSoundFeedback(messages[result]);
  }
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
      <div className="setup-audio">
        <label className="check">
          <input type="checkbox" checked={sound} onChange={toggleSound} />
          {id ? "Suara alarm" : "Alarm sound"}
        </label>
        <button type="button" className="text-btn" onClick={() => void testAlarm()}>
          <Volume2 size={15} /> {id ? "Tes suara" : "Test sound"}
        </button>
        {soundFeedback && <p role="status">{soundFeedback}</p>}
      </div>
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
