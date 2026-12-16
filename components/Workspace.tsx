"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";
import {
  Clock3,
  AlarmClock,
  AlarmClockCheck,
  History,
  Maximize,
  Minimize,
  SlidersHorizontal,
  Library,
  ArrowLeft,
  Square,
  Plus,
  Copy,
  Trash2,
  RotateCcw,
  Pencil,
  Pause,
  Play,
} from "lucide-react";
import {
  archive,
  draftOf,
  blockSeconds,
  blockElapsed,
  duration,
  totalSeconds,
  pausedAt,
  scheduleEnd,
  toggleRunPause,
  timeline,
  position,
  pomodoroPresets,
  shortTime,
  type Routine,
  type RecordEntry,
} from "@/lib/timeflow";
import { change, snapshot, serverSnapshot, subscribe } from "@/lib/store";
import { unlock, notify } from "@/lib/audio";
import { downloadExtension } from "@/lib/extension";
import { Clock } from "./Clock";
import { Panel } from "./Panel";
import { Editor } from "./Editor";
import { HistoryDurationEditor } from "./HistoryDurationEditor";
import { ScheduleSetup } from "./ScheduleSetup";
import { Preferences } from "./Preferences";
import { Mark } from "./Artwork";
type View = "alarm" | "setup" | "schedule" | "settings" | "history" | "history-edit" | "library" | "help" | null;
type Prompt = Event & { prompt: () => Promise<void> };
export default function Workspace() {
  const data = useSyncExternalStore(subscribe, snapshot, serverSnapshot),
    s = data.settings,
    id = s.lang === "id",
    t = (a: string, b: string) => (id ? a : b);
  const [view, open] = useState<View>(null),
    [focus, setFocus] = useState(false),
    [idle, setIdle] = useState(false),
    [msg, message] = useState(""),
    [historyEdit, setHistoryEdit] = useState<RecordEntry | null>(null),
    [confirm, askState] = useState<{
      text: string;
      yes: () => void;
      label?: string;
    } | null>(null);
  const isScheduleView = view === "setup" || view === "schedule" || view === "history-edit";
  const scheduleHeading = useRef<HTMLHeadingElement>(null);
  const clockAction = useRef<HTMLButtonElement>(null);
  const wasScheduleView = useRef(false);
  const switchSchedule = useCallback((next: "setup" | null) => {
    if (!document.startViewTransition || s.reduced ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      open(next);
      return;
    }
    document.startViewTransition(() => {
      flushSync(() => open(next));
    });
  }, [s.reduced]);
  useEffect(() => {
    if (isScheduleView) scheduleHeading.current?.focus();
    else if (wasScheduleView.current) clockAction.current?.focus();
    wasScheduleView.current = isScheduleView;
  }, [isScheduleView]);
  const installEvent = useRef<Prompt | null>(null);
  const ask = (text: string, yes: () => void, label?: string) =>
    askState({ text, yes, label });
  const backToHistory = useCallback(() => {
    setHistoryEdit(null);
    open("history");
  }, []);
  const prepareDraft = useCallback((r?: Routine) => {
    change((d) => ({
      ...d,
      draft: r
        ? draftOf(r)
        : d.draft
          ? { ...d.draft, immediate: true }
          : draftOf(d.run ?? undefined),
    }));
  }, []);
  const edit = useCallback((r?: Routine) => {
    prepareDraft(r);
    open("schedule");
  }, [prepareDraft]);
  const toggleFull = useCallback(async () => {
    if (snapshot().settings.sound) void unlock();
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (focus) {
      setFocus(false);
      return;
    }
    if (document.documentElement.requestFullscreen) {
      try {
        await document.documentElement.requestFullscreen({
          navigationUI: "hide",
        });
        setFocus(true);
        return;
      } catch {}
    }
    setFocus(true);
  }, [focus]);
  const mute = useCallback(() => {
    if (!snapshot().settings.sound) void unlock();
    change((d) => ({
      ...d,
      settings: { ...d.settings, sound: !d.settings.sound },
    }));
  }, []);
  useEffect(() => {
    if (!s.sound) return;
    const prepareAudio = () => void unlock();
    window.addEventListener("click", prepareAudio, true);
    window.addEventListener("keydown", prepareAudio, true);
    return () => {
      window.removeEventListener("click", prepareAudio, true);
      window.removeEventListener("keydown", prepareAudio, true);
    };
  }, [s.sound]);
  useEffect(() => {
    const f = () => setFocus(!!document.fullscreenElement),
      storage = () =>
        message(
          snapshot().settings.lang === "id"
            ? "Penyimpanan lokal bermasalah. Ekspor cadangan sebelum menutup tab."
            : "Local storage unavailable. Export a backup before closing.",
        ),
      install = (e: Event) => {
        e.preventDefault();
        installEvent.current = e as Prompt;
      };
    document.addEventListener("fullscreenchange", f);
    window.addEventListener("timeflow:storage-error", storage);
    window.addEventListener("beforeinstallprompt", install);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => {
      document.removeEventListener("fullscreenchange", f);
      window.removeEventListener("timeflow:storage-error", storage);
      window.removeEventListener("beforeinstallprompt", install);
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = s.lang;
  }, [s.lang]);
  useEffect(() => {
    if (!msg) return;
    const h = setTimeout(() => message(""), 5000);
    return () => clearTimeout(h);
  }, [msg]);
  useEffect(() => {
    if (!focus || !s.autoHide || view) return;
    let h: ReturnType<typeof setTimeout>;
    const wake = () => {
      setIdle(false);
      clearTimeout(h);
      h = setTimeout(() => setIdle(true), 3000);
    };
    wake();
    for (const e of ["pointermove", "pointerdown", "keydown"])
      window.addEventListener(e, wake);
    return () => {
      clearTimeout(h);
      for (const e of ["pointermove", "pointerdown", "keydown"])
        window.removeEventListener(e, wake);
    };
  }, [focus, s.autoHide, view]);
  useEffect(() => {
    if (!(focus || data.run) || !s.awake || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | undefined,
      closed = false;
    const request = async () => {
      if (document.hidden) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (closed) await next.release();
        else lock = next;
      } catch {}
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      closed = true;
      void lock?.release();
      document.removeEventListener("visibilitychange", request);
    };
  }, [focus, data.run, s.awake]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isScheduleView && !confirm) {
        e.preventDefault();
        if (view === "history-edit") backToHistory();
        else if (view === "setup") switchSchedule(null);
        else open(null);
        return;
      }
      if (
        confirm ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.repeat ||
        (e.target instanceof HTMLElement &&
          e.target.closest("input,select,textarea,[contenteditable=true]"))
      )
        return;
      if (view) return;
      switch (e.key.toLowerCase()) {
        case "f":
          void toggleFull();
          break;
        case "s":
          if (snapshot().run) edit();
          else switchSchedule("setup");
          break;
        case "m":
          mute();
          break;
        case "h":
          open("help");
          break;
        case "escape":
          if (focus) void toggleFull();
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [view, confirm, edit, mute, toggleFull, focus, isScheduleView, backToHistory, switchSchedule]);
  const alarmAt = data.alarmAt;
  useEffect(() => {
    if (alarmAt === undefined) return;
    const check = () => {
      const now = Date.now();
      if (now < alarmAt || snapshot().alarmAt !== alarmAt) return;
      const settings = snapshot().settings;
      if (now - alarmAt < 60000) {
        void notify("alarm:" + alarmAt, settings, settings.finish, "ending");
        message("Alarm · " + shortTime(alarmAt, settings));
      }
      change((d) => d.alarmAt === alarmAt ? { ...d, alarmAt: undefined } : d);
    };
    const timer = setInterval(check, 500);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [alarmAt]);
  useEffect(() => {
    const r = data.run;
    if (!r || pausedAt(r) !== undefined) return;
    // Catch a boundary just reached on load, or crossed since the last tick.
    const lastPause = r.pauses?.at(-1);
    const resumedAt = lastPause?.duration === undefined ? -Infinity : lastPause.at + lastPause.duration;
    let prior = Math.max(Date.now() - 1800, resumedAt),
      finished = false;
    const tick = () => {
      const now = Date.now(),
        p = position(r, now),
        settings = snapshot().settings;
      if (p.done && !finished) {
        const current = snapshot().run;
        if (!current || current.id !== r.id || pausedAt(current) !== undefined) return;
        const end = scheduleEnd(current);
        if (now < end) return;
        finished = true;
        if (end > prior)
          void notify(r.id + ":done", settings, settings.finish, "ending");
        change((d) => (
          d.run?.id === r.id && pausedAt(d.run) === undefined && now >= scheduleEnd(d.run)
            ? archive(d, "completed", now)
            : d
        ));
        message(
          settings.lang === "id" ? "Jadwal selesai." : "Schedule completed.",
        );
      } else if (
        p.active &&
        p.active.start > prior
      ) {
        const index = p.active.index;
        if (index > 0) {
          const previous = r.blocks[index - 1].name;
          message(settings.lang === "id"
            ? `${previous} selesai · Berikutnya ${p.active.name}`
            : `${previous} finished · Up next: ${p.active.name}`);
        }
        if (index > 0 || settings.startSound) {
          void notify(r.id + ":" + index, settings, settings.tone, index > 0 ? "ending" : "normal");
        }
      }
      prior = now;
    };
    tick();
    const timer = setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [data.run]);
  const close = () => {
    setHistoryEdit(null);
    if (view === "setup") switchSchedule(null);
    else open(null);
  };
  const togglePause = useCallback(() => {
    const run = snapshot().run;
    if (!run) return;
    const pause = pausedAt(run);
    change((d) => d.run?.id === run.id && pausedAt(d.run) === pause
      ? { ...d, run: toggleRunPause(d.run, Date.now()) }
      : d);
  }, []);
  const cancelRun = () => {
    const run = data.run;
    if (!run) return;
    ask(
      t("Batalkan jadwal", "Cancel schedule") + " “" + run.name + "”?",
      () => {
        change((d) =>
          d.run?.id === run.id ? archive(d, "cancelled", Date.now()) : d,
        );
        close();
      },
      t("Ya, batalkan jadwal", "Yes, cancel schedule"),
    );
  };
  const start = (routine: Routine, { consumeDraft = true } = {}) => {
    const go = () => {
      if (snapshot().settings.sound) void unlock();
      const start = Date.now();
      const r = {
        id: crypto.randomUUID(),
        name: routine.name,
        blocks: routine.blocks,
        start,
      };
      change((v) => ({
        ...archive(v, "cancelled", start),
        run: r,
        draft: consumeDraft ? null : v.draft,
      }));
      if (s.startSound) void notify(r.id + ":0", s, s.tone);
      close();
    };
    if (data.run)
      ask(
        t(
          "Ganti jadwal yang sedang berjalan?",
          "Replace the running schedule?",
        ),
        go,
      );
    else go();
  };
  const libraryEdit = (r: Routine) => {
    const next = draftOf(r);
    next.id = r.id;
    change((d) => ({ ...d, draft: next }));
    open("schedule");
  };
  const saveTemplate = () => {
    const d = data.draft!;
    const r = { id: d.id, name: d.name, blocks: d.blocks };
    change((v) => ({
      ...v,
      templates: [...v.templates.filter((x) => x.id !== r.id), r],
    }));
    open("library");
  };
  const action = (label: string, Icon: typeof Clock3, fn: () => void) => (
    <button
      type="button"
      className="icon"
      aria-label={label}
      title={label}
      onClick={fn}
    >
      <Icon size={18} />
    </button>
  );
  const title =
    view === "alarm" ? "Alarm" : view === "setup"
      ? t("Buat jadwal", "Create schedule")
      : view === "schedule"
      ? t("Editor jadwal", "Schedule editor")
      : view === "history-edit"
      ? t("Edit durasi", "Edit duration")
      : view === "library"
        ? t("Pustaka template", "Template library")
        : view === "settings" || view === "help"
          ? t("Pengaturan", "Settings")
          : t("Riwayat jadwal", "Schedule history");
  const nFinished = (h: RecordEntry) =>
    timeline(h).filter((b) => b.end <= h.stopped);
  const hidden = focus && idle && s.autoHide && !view;
  const paused = data.run !== null && pausedAt(data.run) !== undefined;
  const focusedEnd = focus && data.run && !paused ? scheduleEnd(data.run) : null;
  const draft = data.draft;
  const editor = draft && (
    <Editor
      d={draft}
      s={s}
      set={(draft) => change((d) => ({ ...d, draft }))}
      start={() => start(draft)}
      save={() => {
        close();
        message(t("Draft tersimpan.", "Draft saved."));
      }}
      template={saveTemplate}
      clear={() =>
        ask(t("Hapus draft jadwal ini?", "Delete this draft?"), () => {
          change((d) => ({ ...d, draft: null }));
          close();
        })
      }
      end={data.run ? cancelRun : undefined}
    />
  );
  return (
    <main
      className={
        "workspace theme-" +
        s.theme +
        (focus ? " focused" : "") +
        (hidden ? " inactive" : "") +
        (hidden && s.hideCursor ? " cursor-off" : "") +
        (s.reduced ? " reduced" : "")
      }
      style={{ "--brightness": s.brightness / 100 } as React.CSSProperties}
    >
      {focus ? (
        <div className="focus-toolbar">
          {focusedEnd !== null && (
            <p className="focus-schedule-end">
              {t("Jadwal selesai pukul", "Schedule ends at")}{" "}
              <time dateTime={new Date(focusedEnd).toISOString()}>
                {shortTime(focusedEnd, s)}
              </time>
            </p>
          )}
          {paused && <p className="focus-schedule-end">{t("Jadwal dijeda", "Schedule paused")}</p>}
          <div className="focus-toolbar-actions">
            {data.run && (
              <>
                {action(paused ? t("Lanjutkan", "Resume") : t("Jeda", "Pause"), paused ? Play : Pause, togglePause)}
                {action(t("Batalkan jadwal", "Cancel schedule"), Square, cancelRun)}
              </>
            )}
            <button
              className="icon"
              aria-label={t("Keluar layar penuh", "Exit fullscreen")}
              title={t("Keluar layar penuh", "Exit fullscreen")}
              onClick={() => void toggleFull()}
            >
              <Minimize size={16} />
            </button>
          </div>
        </div>
      ) : (
        <header className="topbar">
          <div className="shell bar-inner">
            <a
              className="brand"
              href="#"
              onClick={(e) => {
                e.preventDefault();
                close();
              }}
            >
              <Mark />
              timeflow<span>.</span>
            </a>
            {!isScheduleView && (
              <div className="topbar-actions">
                <nav className="main-nav" aria-label={t("Utama", "Main")}>
                  {([
                    ["alarm", alarmAt ? AlarmClockCheck : AlarmClock, "Alarm"],
                    ["library", Library, t("Pustaka", "Library")],
                    ["history", History, t("Riwayat", "History")],
                    ["settings", SlidersHorizontal, t("Pengaturan", "Settings")],
                  ] as const).map(([target, Icon, label]) => (
                    <button
                      key={target}
                      type="button"
                      className="text-btn"
                      aria-label={label}
                      title={label}
                      aria-haspopup="dialog"
                      onClick={() => open(target)}
                    >
                      <Icon size={16} />
                      <span>{label}</span>
                    </button>
                  ))}
                </nav>
                <button
                  type="button"
                  className="text-btn focus-entry"
                  aria-label={t("Mode fokus", "Focus mode")}
                  title={t("Mode fokus", "Focus mode")}
                  onClick={() => {
                    close();
                    void toggleFull();
                  }}
                >
                  <Maximize size={15} />
                  <span>{t("Mode fokus", "Focus mode")}</span>
                </button>
              </div>
            )}
          </div>
        </header>
      )}
      <div className="shell body-shell">
        {isScheduleView ? (
          <section className="schedule-page" aria-labelledby="schedule-page-title">
            <button
              className="text-btn schedule-back"
              onClick={view === "history-edit" ? backToHistory : close}
            >
              <ArrowLeft size={16} />
              {view === "history-edit"
                ? t("Kembali ke riwayat", "Back to history")
                : t("Kembali ke jam", "Back to clock")}
            </button>
            <h1 id="schedule-page-title" ref={scheduleHeading} tabIndex={-1}>
              {title}
            </h1>
            {view === "setup" ? (
              <ScheduleSetup
                id={id}
                start={start}
                recent={data.history[0]}
                replay={(routine) => start(routine, { consumeDraft: false })}
                prepareCustom={() => prepareDraft()}
                custom={editor}
              />
            ) : view === "history-edit" && historyEdit ? (
              <HistoryDurationEditor
                routine={historyEdit}
                settings={s}
                start={(routine) => start(routine, { consumeDraft: false })}
              />
            ) : editor}
          </section>
        ) : (
          <Clock
            s={s}
            run={data.run}
            focused={focus}
            edit={() => (data.run ? edit() : switchSchedule("setup"))}
            cancel={cancelRun}
            togglePause={togglePause}
            actionRef={clockAction}
          />
        )}
      </div>
      {view && !isScheduleView && (
        <Panel
          key={view}
          title={title}
          close={close}
          closeLabel={t("Tutup", "Close")}
        >
          {view === "alarm" && (
            <form className="form-stack" onSubmit={(event) => {
              event.preventDefault();
              const [hour, minute] = String(new FormData(event.currentTarget).get("time")).split(":").map(Number);
              const next = new Date();
              next.setHours(hour, minute, 0, 0);
              if (next.getTime() <= Date.now()) next.setDate(next.getDate() + 1);
              change((d) => ({ ...d, alarmAt: next.getTime() }));
              close();
              message("Alarm · " + next.toLocaleString(s.lang, { dateStyle: "medium", timeStyle: "short" }));
            }}>
              <label>
                {t("Waktu alarm", "Alarm time")}
                <input type="time" name="time" required defaultValue={alarmAt
                  ? new Date(alarmAt).toTimeString().slice(0, 5) : "07:00"} />
              </label>
              {alarmAt && <p>{t("Aktif", "Active")} · {new Date(alarmAt).toLocaleString(s.lang, { dateStyle: "medium", timeStyle: "short" })}</p>}
              {document.documentElement.dataset.timeflowConnected ? (
                <p>{t("Ekstensi aktif. Tab boleh ditutup selama browser berjalan.", "Extension active. You can close the tab while the browser runs.")}</p>
              ) : (
                <details>
                  <summary>{t("Agar alarm dan timer berbunyi saat tab ditutup", "Ring alarms and timers after closing this tab")}</summary>
                  <p>{t("Di Chrome atau Edge desktop, ekstrak ZIP. Buka halaman Ekstensi, aktifkan Mode developer, pilih Muat yang belum dipaketkan, lalu pilih folder hasil ekstraksi. Muat ulang TimeFlow. Biarkan browser berjalan. Tanpa ekstensi, biarkan tab terbuka.", "On desktop Chrome or Edge, unzip the download. Open Extensions, enable Developer mode, choose Load unpacked and select the extracted folder. Reload TimeFlow. Keep the browser running. Without the extension, keep this tab open.")}</p>
                  <button type="button" className="secondary" onClick={() => {
                    void downloadExtension().catch(() => message(t("Unduhan gagal.", "Download failed.")));
                  }}>{t("Unduh ekstensi", "Download extension")}</button>
                </details>
              )}
              {(!s.sound || !s.volume || s.finish === "Silent") && (
                <p role="alert">{t("Alarm senyap. Aktifkan suara, volume, dan dering selesai di Pengaturan.", "Alarm muted. Enable sound, volume and completion chime in Settings.")}</p>
              )}
              <button className="primary" type="submit">{alarmAt ? t("Ubah alarm", "Update alarm") : t("Pasang alarm", "Set alarm")}</button>
              {alarmAt && <button className="secondary" type="button" onClick={() => {
                change((d) => ({ ...d, alarmAt: undefined }));
                close();
              }}>{t("Batalkan alarm", "Cancel alarm")}</button>}
            </form>
          )}
          {view === "library" && (
            <div className="form-stack">
              <button
                className="primary"
                onClick={() => {
                  change((d) => ({ ...d, draft: draftOf() }));
                  open("schedule");
                }}
              >
                <Plus size={15} />
                {t("Buat template", "Create template")}
              </button>
              {pomodoroPresets.map((r) => (
                <div className="library-entry" key={`preset:${r.id}`}>
                  <h3>{r.name}</h3>
                  <p>
                    {duration(totalSeconds(r))} · {r.blocks.length / 2} {t("putaran", "rounds")}
                  </p>
                  <div className="wrap">
                    <button className="secondary" onClick={() => edit(r)}>
                      {t("Gunakan", "Use")}
                    </button>
                  </div>
                </div>
              ))}
              {data.templates.map((r) => (
                <div className="library-entry" key={r.id}>
                  <h3>{r.name}</h3>
                  <p>
                    {duration(totalSeconds(r))} · {r.blocks.length}{" "}
                    {t("aktivitas", "activities")}
                  </p>
                  <div className="wrap">
                    <button className="secondary" onClick={() => edit(r)}>
                      {t("Gunakan", "Use")}
                    </button>
                    <button className="text-btn" onClick={() => libraryEdit(r)}>
                      Edit
                    </button>
                    {action(t("Duplikasi", "Duplicate"), Copy, () =>
                      change((d) => ({
                        ...d,
                        templates: [
                          ...d.templates,
                          {
                            ...r,
                            id: crypto.randomUUID(),
                            name: r.name + " (2)",
                          },
                        ],
                      })),
                    )}
                    {action(t("Hapus", "Delete"), Trash2, () =>
                      ask(
                        t("Hapus template", "Delete template") +
                          " " +
                          r.name +
                          "?",
                        () =>
                          change((d) => ({
                            ...d,
                            templates: d.templates.filter((x) => x.id !== r.id),
                          })),
                      ),
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {view === "history" && (
            <div className="form-stack">
              <div className="stats">
                {[
                  [
                    data.history.filter((h) => h.status === "completed").length,
                    t("Jadwal selesai", "Schedules done"),
                  ],
                  [
                    data.history.flatMap(nFinished).length,
                    t("Sesi selesai", "Sessions done"),
                  ],
                  [
                    data.history
                      .flatMap(nFinished)
                      .reduce((n, b) => n + blockSeconds(b), 0) / 60,
                    "Total min",
                  ],
                  [
                    data.history
                      .flatMap(nFinished)
                      .filter(
                        (b) =>
                          new Date(b.end).toDateString() ===
                          new Date().toDateString(),
                      )
                      .reduce((n, b) => n + blockSeconds(b), 0) / 60,
                    t("Menit hari ini", "Minutes today"),
                  ],
                ].map(([n, l]) => (
                  <div key={l}>
                    <strong>{Math.floor(Number(n))}</strong>
                    <small>{l}</small>
                  </div>
                ))}
              </div>
              {!data.history.length && (
                <p>
                  {t(
                    "Jadwal yang selesai atau diakhiri akan muncul di sini.",
                    "Completed and ended schedules will appear here.",
                  )}
                </p>
              )}
              {data.history.map((h) => (
                <article className="history-entry" key={h.id}>
                  <details>
                    <summary>
                      {h.name} · {new Date(h.start).toLocaleDateString(s.lang)}
                    </summary>
                    <p>
                      {h.status === "completed"
                        ? t("Selesai", "Completed")
                        : t("Diakhiri", "Ended")}{" "}
                      · {nFinished(h).length}/{h.blocks.length}{" "}
                      {t("sesi selesai", "sessions completed")}
                    </p>
                    {timeline(h).map((b) => (
                      <p key={b.index}>
                        {b.name} · {shortTime(b.start, s)} · {duration(blockSeconds(b))} ·{" "}
                        {duration(Math.round(
                          blockElapsed(h, b, h.stopped) / 1000,
                        ))}{" "}
                        {t("berlalu", "elapsed")}
                      </p>
                    ))}
                  </details>
                  <div className="history-actions">
                    <button
                      type="button"
                      className="text-btn"
                      aria-label={t("Edit durasi ", "Edit duration ") + h.name}
                      onClick={() => {
                        setHistoryEdit(h);
                        open("history-edit");
                      }}
                    >
                      <Pencil size={14} />
                      {t("Edit durasi", "Edit duration")}
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      aria-label={t("Pakai lagi ", "Use again ") + h.name}
                      onClick={() => start(h, { consumeDraft: false })}
                    >
                      <RotateCcw size={14} />
                      {t("Pakai lagi", "Use again")}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
          {(view === "settings" || view === "help") && (
            <Preferences
              showShortcuts={view === "help"}
              data={data}
              ask={ask}
              message={message}
              install={() => {
                if (installEvent.current) {
                  void installEvent.current.prompt();
                  installEvent.current = null;
                } else
                  message(
                    t(
                      "Buka menu browser lalu pilih Instal aplikasi atau Tambah ke Layar Utama.",
                      "Open the browser menu and select Install app or Add to Home Screen.",
                    ),
                  );
              }}
            />
          )}
          {msg && (
            <p role="status" className="notice">
              {msg}
            </p>
          )}
        </Panel>
      )}
      {confirm && (
        <Panel
          title={t("Konfirmasi", "Confirm")}
          closeLabel={t("Batal", "Cancel")}
          close={() => askState(null)}
        >
          <p>{confirm.text}</p>
          <div className="wrap">
            <button className="secondary" onClick={() => askState(null)}>
              {t("Batal", "Cancel")}
            </button>
            <button
              className="primary"
              onClick={() => {
                confirm.yes();
                askState(null);
              }}
            >
              {confirm.label ?? t("Lanjutkan", "Continue")}
            </button>
          </div>
        </Panel>
      )}
      {!view && msg && (
        <p role="status" className="toast">
          {msg}
        </p>
      )}
    </main>
  );
}
