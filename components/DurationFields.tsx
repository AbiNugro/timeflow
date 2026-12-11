import type { Block } from "@/lib/timeflow";

export function DurationFields({
  block,
  id,
  showSeconds = block.seconds !== undefined,
  onChange,
}: {
  block: Block;
  id: boolean;
  showSeconds?: boolean;
  onChange: (value: Partial<Block>) => void;
}) {
  return (
    <div className="field-row">
      <label>
        {id ? "Durasi (menit)" : "Duration (minutes)"}
        <input
          type="number"
          inputMode="numeric"
          min={showSeconds ? 0 : 1}
          max={1440}
          value={showSeconds ? block.minutes : (block.minutes || "")}
          onChange={(event) =>
            onChange({
              minutes: Math.max(
                0,
                Math.min(1440, Math.trunc(event.target.valueAsNumber || 0)),
              ),
            })
          }
        />
      </label>
      {showSeconds && (
        <label>
          {id ? "Detik" : "Seconds"}
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={59}
            value={block.seconds ?? 0}
            onChange={(event) =>
              onChange({
                seconds: Math.max(
                  0,
                  Math.min(59, Math.trunc(event.target.valueAsNumber || 0)),
                ),
              })
            }
          />
        </label>
      )}
    </div>
  );
}
