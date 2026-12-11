"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Clock3,
  CalendarRange,
  History,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  SlidersHorizontal,
  Library,
  ArrowUpRight,
  Keyboard,
  Layers,
  Plus,
  Copy,
  Trash2,
  BookOpen,
  GraduationCap,
  SlidersVertical,
  HardDrive,
} from "lucide-react";
import {
  archive,
  draftOf,
  draftStart,
  total,
  timeline,
  position,
  pomodoroPresets,
  shortTime,
  type Routine,
  type Draft,
  type RecordEntry,
} from "@/lib/timeflow";
import { change, snapshot, serverSnapshot, subscribe } from "@/lib/store";
import { unlock, notify } from "@/lib/audio";
import { Clock } from "./Clock";
import { Panel } from "./Panel";
import { Editor } from "./Editor";
import { Preferences } from "./Preferences";
import { Artwork, Mark } from "./Artwork";
type View = "schedule" | "settings" | "history" | "library" | "help" | null;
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
    [confirm, askState] = useState<{
      text: string;
      yes: () => void;
      label?: string;
    } | null>(null);
  const installEvent = useRef<Prompt | null>(null);
  const ask = (text: string, yes: () => void, label?: string) =>
    askState({ text, yes, label });
  const edit = useCallback((r?: Routine) => {
    change((d) => ({
      ...d,
      draft: r
        ? draftOf(r)
        : (d.draft ??
          (d.run
            ? {
                ...draftOf(d.run),
                immediate: false,
                date: new Date(
                  d.run.start -
                    new Date(d.run.start).getTimezoneOffset() * 60000,
                )
                  .toISOString()
                  .slice(0, 10),
                time: new Date(d.run.start).toTimeString().slice(0, 5),
              }
            : draftOf())),
    }));
    open("schedule");
  }, []);
  const toggleFull = useCallback(async () => {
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
    unlock();
    change((d) => ({
      ...d,
      settings: { ...d.settings, sound: !d.settings.sound },
    }));
  }, []);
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
          edit();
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
  }, [view, confirm, edit, mute, toggleFull, focus]);
  useEffect(() => {
    const r = data.run;
    if (!r) return;
    let prior = Date.now() - 100,
      finished = false;
    const tick = () => {
      const now = Date.now(),
        p = position(r, now),
        settings = snapshot().settings;
      if (p.done && !finished) {
        finished = true;
        const end = r.start + total(r) * 60000;
        if (now - end < 1800)
          void notify(r.id + ":done", settings, settings.finish, "ending");
        change((d) => (d.run?.id === r.id ? archive(d, "completed", now) : d));
        message(
          settings.lang === "id" ? "Jadwal selesai." : "Schedule completed.",
        );
      } else if (
        p.active &&
        p.active.start >= prior &&
        now - p.active.start < 1800 &&
        (p.active.index > 0 || settings.startSound)
      ) {
        void notify(
          r.id + ":" + p.active.index,
          settings,
          settings.tone,
          p.active.index > 0 ? "ending" : "normal",
        );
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
  const close = () => open(null);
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
  const start = (d: Draft) => {
    unlock();
    const go = () => {
      const start = draftStart(d),
        r = { id: crypto.randomUUID(), name: d.name, blocks: d.blocks, start };
      change((v) => ({
        ...archive(v, "cancelled", Date.now()),
        run: r,
        draft: null,
      }));
      if (d.immediate && s.startSound) void notify(r.id + ":0", s, s.tone);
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
  const shortcuts = [
    ["F", t("Layar penuh", "Fullscreen")],
    ["S", t("Jadwal", "Schedule")],
    ["M", t("Suara", "Sound")],
    ["H", t("Pintasan", "Shortcuts")],
    ["Esc", t("Tutup", "Close")],
  ];
  const title =
    view === "schedule"
      ? t("Editor jadwal", "Schedule editor")
      : view === "library"
        ? t("Pustaka template", "Template library")
        : view === "settings"
          ? t("Pengaturan", "Settings")
          : view === "history"
            ? t("Riwayat jadwal", "Schedule history")
            : t("Pintasan keyboard", "Keyboard shortcuts");
  const nFinished = (h: RecordEntry) =>
    timeline(h).filter((b) => b.end <= h.stopped);
  const hidden = focus && idle && s.autoHide && !view;
  const scheduleEnd =
    focus && data.run ? data.run.start + total(data.run) * 60000 : null;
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
          {scheduleEnd !== null && (
            <p className="focus-schedule-end">
              {t("Jadwal selesai pukul", "Schedule ends at")}{" "}
              <time dateTime={new Date(scheduleEnd).toISOString()}>
                {shortTime(scheduleEnd, s)}
              </time>
            </p>
          )}
          <button
            className="exit-focus secondary"
            onClick={() => void toggleFull()}
          >
            <Minimize size={16} />
            {t("Keluar layar penuh", "Exit fullscreen")}
          </button>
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
            <nav aria-label={t("Navigasi", "Navigation")}>
              <button className="nav-active" onClick={close}>
                <Clock3 />
                {t("Jam", "Clock")}
              </button>
              <button onClick={() => edit()}>
                <CalendarRange />
                {t("Jadwal", "Schedule")}
              </button>
              <button onClick={() => open("history")}>
                <History />
                {t("Riwayat", "History")}
              </button>
            </nav>
            <div className="utilities">
              {action(
                s.sound
                  ? t("Matikan suara", "Mute")
                  : t("Aktifkan suara", "Enable sound"),
                s.sound ? Volume2 : VolumeX,
                mute,
              )}
              {action(t("Pengaturan", "Settings"), SlidersHorizontal, () =>
                open("settings"),
              )}
              <i />
              {action(
                t("Layar penuh", "Fullscreen"),
                Maximize,
                () => void toggleFull(),
              )}
            </div>
          </div>
        </header>
      )}
      <div className="shell body-shell">
        <Clock
          s={s}
          run={data.run}
          focused={focus}
          edit={() => edit()}
          full={() => void toggleFull()}
          cancel={cancelRun}
        />
        <section className="routines">
          <div className="section-head">
            <div>
              <h2>{t("Rutinitas cepat", "Quick routines")}</h2>
              <p>
                {t(
                  "Pilih template untuk memulai sesi fokus.",
                  "Choose a template to start a focus session.",
                )}
              </p>
            </div>
            <button className="library-btn" onClick={() => open("library")}>
              <Library size={15} />
              <span className="desktop-label">
                {t("Pustaka template", "Template library")}
              </span>
              <span className="mobile-label">{t("Pustaka", "Library")}</span>
            </button>
          </div>
          <div
            className="wrap pomodoro-shortcuts"
            role="group"
            aria-label="Pomodoro"
          >
            {pomodoroPresets.map((r) => (
              <button className="secondary" key={r.id} onClick={() => edit(r)}>
                {r.name}
              </button>
            ))}
          </div>
          <div className="routine-grid">
            {[...data.templates.slice(0, 2), null].map((r, i) => {
              const I = r
                ? i === 0
                  ? GraduationCap
                  : BookOpen
                : SlidersVertical;
              return (
                <button
                  className="routine"
                  key={r?.id ?? "custom"}
                  onClick={() =>
                    r
                      ? edit(r)
                      : (change((d) => ({ ...d, draft: draftOf() })),
                        open("schedule"))
                  }
                >
                  <Artwork variant={r ? i : 2} />
                  <div className="routine-info">
                    <div className="routine-title">
                      <I size={17} />
                      <h3>
                        {r?.name ?? t("Rutinitas kustom", "Custom routine")}
                      </h3>
                      <ArrowUpRight size={17} />
                    </div>
                    <p>
                      {r ? (
                        <>
                          <Clock3 />
                          {total(r)} min<span>·</span>
                          <Layers />
                          {r.blocks.length} {t("aktivitas", "activities")}
                        </>
                      ) : (
                        <>
                          <Plus />
                          {t(
                            "Susun aktivitas sendiri",
                            "Build your own schedule",
                          )}
                        </>
                      )}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
      <footer>
        <div className="shell footer-inner">
          <span>
            <HardDrive size={14} />
            {t("Tersimpan di perangkat ini", "Stored on this device")}
          </span>
          <button onClick={() => open("help")}>
            <Keyboard size={16} />
            {t("Pintasan keyboard", "Keyboard shortcuts")}
            <kbd>H</kbd>
          </button>
        </div>
      </footer>
      {view && (
        <Panel
          key={view}
          title={title}
          close={close}
          closeLabel={t("Tutup", "Close")}
        >
          {view === "schedule" && data.draft && (
            <Editor
              d={data.draft}
              s={s}
              set={(draft) => change((d) => ({ ...d, draft }))}
              start={() => start(data.draft!)}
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
                    {total(r)} min · {r.blocks.length / 2} {t("putaran", "rounds")}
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
                    {total(r)} min · {r.blocks.length}{" "}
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
                      .reduce((n, b) => n + b.minutes, 0),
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
                      .reduce((n, b) => n + b.minutes, 0),
                    t("Menit hari ini", "Minutes today"),
                  ],
                ].map(([n, l]) => (
                  <div key={l}>
                    <strong>{n}</strong>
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
                <details key={h.id}>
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
                      {b.name} · {shortTime(b.start, s)} · {b.minutes} min ·{" "}
                      {Math.round(
                        Math.max(0, Math.min(h.stopped, b.end) - b.start) /
                          60000,
                      )}{" "}
                      {t("menit berlalu", "minutes elapsed")}
                    </p>
                  ))}
                </details>
              ))}
            </div>
          )}
          {view === "settings" && (
            <Preferences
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
          {view === "help" &&
            shortcuts.map(([k, l]) => (
              <div className="switch-row" key={k}>
                {l}
                <kbd>{k}</kbd>
              </div>
            ))}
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
