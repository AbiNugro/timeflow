import { CalendarDays, Plus, Activity } from "lucide-react";
import type { Ref } from "react";
import { useClockTime } from "@/lib/use-clock-time";
import { ClockPrayer } from "./PrayerSchedule";
import {
  dayProgress,
  position,
  blockSeconds,
  duration,
  shortTime,
  pausedAt,
  type Settings,
  type Run,
} from "@/lib/timeflow";
export function Clock({
  s,
  run,
  focused,
  edit,
  cancel,
  togglePause,
  actionRef,
}: {
  s: Settings;
  run: Run | null;
  focused: boolean;
  edit: () => void;
  cancel: () => void;
  togglePause: () => void;
  actionRef: Ref<HTMLButtonElement>;
}) {
  const now = useClockTime();
  const id = s.lang === "id",
    dt = now === null ? null : new Date(now),
    parts = dt
      ? new Intl.DateTimeFormat(s.lang, {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hourCycle: s.hour12 ? "h12" : "h23",
        }).formatToParts(dt)
      : [];
  const get = (p: string) => parts.find((x) => x.type === p)?.value;
  const pos = run && now !== null ? position(run, now) : null,
    a = pos?.active;
  const paused = run !== null && pausedAt(run) !== undefined;
  const remainingSeconds = Math.ceil((pos?.remaining ?? 0) / 1000);
  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor(remainingSeconds / 60) % 60;
  const seconds = String(remainingSeconds % 60).padStart(2, "0");
  const countdownMinutes = String(minutes).padStart(2, "0");
  const countdown = `${hours ? `${hours}:` : ""}${countdownMinutes}:${seconds}`;
  const countdownLabel = a && (
    <p className="session-countdown">
      <span role="timer">{countdown}</span>{" "}
      {paused ? (id ? "dijeda" : "paused") : (id ? "tersisa" : "remaining")}
    </p>
  );
  const percent =
    now === null
      ? null
      : Math.floor(100 * (a && pos ? pos.progress : dayProgress(now)));
  const metric = a
    ? id
      ? "Progres sesi"
      : "Session progress"
    : id
      ? "Hari berlalu"
      : "Day elapsed";
  const showSessionProgress = s.progress && Boolean(a);
  return (
    <section
      className="clock-area"
      aria-label={id ? "Jam lokal" : "Local clock"}
    >
      <div className="clock-center">
        <div className="clock-face">
          {s.date && !a && (
            <div className="date">
              <CalendarDays size={15} />
              {dt
                ? new Intl.DateTimeFormat(s.lang, {
                    weekday: "long",
                    day: "numeric",
                    month: s.dateStyle === "long" ? "long" : "short",
                    year: "numeric",
                  }).format(dt)
                : "—"}
            </div>
          )}
          <h1
            className={`clock clock-${s.size} font-${s.font}`}
            aria-live="off"
            aria-label={
              dt
                ? parts.map(({ value }) => value).join("").replaceAll(".", ":")
                : undefined
            }
          >
            {get("hour") ?? "––"}
            <span className="colon">:</span>
            {get("minute") ?? "––"}
            <span className="clock-seconds">
              <span className="colon">:</span>
              {get("second") ?? "––"}
            </span>
            {s.hour12 && <small>{get("dayPeriod")}</small>}
          </h1>
          {(s.prayerCity || (focused && a)) && (
            <div className="clock-caption">
              {focused && a && <h2>{a.name}</h2>}
              {focused && countdownLabel}
              {s.prayerCity && <ClockPrayer now={now} s={s} compact={!focused} />}
            </div>
          )}
        </div>
        <div className="session-details">
          {a && run && pos ? (
            <div className="session">
              {run.blocks.length > 1 && (
                <small>
                  <Activity size={14} /> {id ? "SESI" : "SESSION"} {a.index + 1}/
                  {run.blocks.length}
                </small>
              )}
              <h2>{a.name}</h2>
              {!focused && countdownLabel}
            </div>
          ) : null}
          {run && !paused && s.upcoming && pos?.next && (
            <p className="next-session">
              {id ? "Berikutnya" : "Up next"} · {pos.next.name} ·{" "}
              {shortTime(pos.next.start, s)} · {duration(blockSeconds(pos.next))}
            </p>
          )}
        </div>
        {(s.percentage || showSessionProgress) && (
          <div className="focus-progress">
            {s.percentage && (
              <p>
                <span>{metric}</span> <span className="progress-value">{percent ?? "—"}%</span>
              </p>
            )}
            {showSessionProgress && (
              <progress aria-label={metric} max={1} value={pos?.progress} />
            )}
          </div>
        )}
        <div className="clock-actions">
          {a && (
            <button className="secondary" onClick={togglePause}>
              {paused ? (id ? "Lanjutkan" : "Resume") : (id ? "Jeda" : "Pause")}
            </button>
          )}
          <button ref={actionRef} className={run ? "text-btn" : "primary"} onClick={edit}>
            {!run && <Plus size={16} />}
            {run
              ? id
                ? "Kelola jadwal"
                : "Manage schedule"
              : id
                ? "Buat jadwal"
                : "Create schedule"}
          </button>
          {run && (
            <button className="text-btn danger" onClick={cancel}>
              {id ? "Batalkan jadwal" : "Cancel schedule"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
