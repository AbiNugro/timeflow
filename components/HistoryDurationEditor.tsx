import { useState, type FormEvent } from "react";
import { Play } from "lucide-react";
import {
  blockSeconds,
  duration,
  shortTime,
  totalSeconds,
  type Routine,
  type Settings,
} from "@/lib/timeflow";
import { useClockTime } from "@/lib/use-clock-time";
import { DurationFields } from "./DurationFields";

export function HistoryDurationEditor({
  routine,
  settings,
  start,
}: {
  routine: Routine;
  settings: Settings;
  start: (routine: Routine) => void;
}) {
  const [blocks, setBlocks] = useState(routine.blocks);
  const [showError, setShowError] = useState(false);
  const now = useClockTime();
  const edited = { ...routine, blocks };
  const total = totalSeconds(edited);
  const id = settings.lang === "id";
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocks.some((block) => {
      const seconds = blockSeconds(block);
      return seconds <= 0 || seconds > 86400;
    })) {
      setShowError(true);
      return;
    }
    start(edited);
  }
  return (
    <form className="form-stack history-duration-editor" onSubmit={submit}>
      <h2>{routine.name}</h2>
      {blocks.map((block, index) => (
        <fieldset key={index}>
          <legend>{block.name}</legend>
          <DurationFields
            block={block}
            id={id}
            showSeconds
            onChange={(value) => {
              setShowError(false);
              setBlocks((current) =>
                current.map((item, i) => (i === index ? { ...item, ...value } : item)),
              );
            }}
          />
        </fieldset>
      ))}
      <div className="editor-submit">
        <p>
          {duration(total)} · {id ? "Perkiraan selesai" : "Estimated end"}{" "}
          {now === null ? "—" : shortTime(now + total * 1000, settings)}
        </p>
        {showError && (
          <p className="error" role="alert">
            {id ? "Durasi setiap aktivitas harus antara 1 detik dan 24 jam." : "Each activity needs a duration from 1 second to 24 hours."}
          </p>
        )}
        <button className="primary" type="submit">
          <Play size={15} />
          {id ? "Mulai jadwal" : "Start schedule"}
        </button>
      </div>
    </form>
  );
}
