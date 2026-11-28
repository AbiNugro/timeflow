import { useEffect, useState } from "react";
import {
  CalendarDays,
  Focus,
  Plus,
  ArrowUpRight,
  Activity,
} from "lucide-react";
import {
  dayProgress,
  position,
  shortTime,
  type Settings,
  type Run,
} from "@/lib/timeflow";
export function Clock({
  s,
  run,
  edit,
  full,
  cancel,
}: {
  s: Settings;
  run: Run | null;
  edit: () => void;
  full: () => void;
  cancel: () => void;
}) {
  const [now, set] = useState<number | null>(null);
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    function tick() {
      clearTimeout(id);
      set(Date.now());
      id = setTimeout(tick, 1000 - (Date.now() % 1000) + 8);
    }
    tick();
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  const id = s.lang === "id",
    dt = now ? new Date(now) : null,
    parts = dt
      ? new Intl.DateTimeFormat(s.lang, {
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: s.hour12 ? "h12" : "h23",
        }).formatToParts(dt)
      : [];
  const get = (p: string) => parts.find((x) => x.type === p)?.value;
  const pos = run && now ? position(run, now) : null,
    a = pos?.active;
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
  return (
    <section
      className="clock-area"
      aria-label={id ? "Jam lokal" : "Local clock"}
    >
      <div className="instrument-meta">
        <span>
          <i className="live-dot" />
          {id ? "Waktu lokal" : "Local time"}
        </span>
        <span className="zone">
          {dt
            ? Intl.DateTimeFormat()
                .resolvedOptions()
                .timeZone.replaceAll("_", " ")
            : "—"}
        </span>
      </div>
      <div className="clock-center">
        <div className="clock-face">
          {s.date && (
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
            aria-label={now === null ? undefined : shortTime(now, s)}
          >
            {get("hour") ?? "––"}
            <span className="colon">:</span>
            {get("minute") ?? "––"}
            {s.hour12 && <small>{get("dayPeriod")}</small>}
          </h1>
          {s.percentage && (
            <div className="ruler">
              <div className="metric">
                <span>{metric}</span>
                <strong>{percent ?? "—"}%</strong>
              </div>
              <div className="ticks" aria-hidden="true">
                {Array.from({ length: 51 }, (_, i) => (
                  <i
                    key={i}
                    className={
                      (i % 5 === 0 ? "major " : "") +
                      (i === Math.floor((percent ?? 0) / 2)
                        ? "current"
                        : i * 2 < (percent ?? 0)
                          ? "passed"
                          : "")
                    }
                  />
                ))}
              </div>
              <div className="ruler-labels" aria-hidden="true">
                {["0", "25", "50", "75", "100%"].map((n) => (
                  <span key={n}>{n}</span>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="session-details">
          {a && run && pos ? (
            <div className="session">
              <small>
                <Activity size={14} /> {id ? "SESI" : "SESSION"} {a.index + 1}/
                {run.blocks.length}
              </small>
              <h2>{a.name}</h2>
              <p>
                {shortTime(a.start, s)} – {shortTime(a.end, s)} ·{" "}
                {Math.ceil(pos.remaining / 60000)}{" "}
                {id ? "menit tersisa" : "min left"}
              </p>
              {s.progress && <progress max={1} value={pos.progress} />}
            </div>
          ) : null}
          {run && s.upcoming && pos?.next && (
            <p className="next-session">
              {id ? "Berikutnya" : "Up next"} · {pos.next.name} ·{" "}
              {shortTime(pos.next.start, s)} · {pos.next.minutes} min
            </p>
          )}
        </div>
        <div className="clock-actions">
          <button className="primary" onClick={edit}>
            <Plus size={16} />
            {run
              ? id
                ? "Kelola jadwal"
                : "Manage schedule"
              : id
                ? "Buat jadwal"
                : "Create schedule"}
          </button>
          <button className="secondary" onClick={full}>
            <Focus size={16} />
            {id ? "Mode fokus" : "Focus mode"}
            <ArrowUpRight size={13} />
          </button>
          {run && (
            <button className="text-btn cancel-run" onClick={cancel}>
              {id ? "Batalkan jadwal" : "Cancel schedule"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
