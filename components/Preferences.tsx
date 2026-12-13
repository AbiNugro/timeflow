import { useRef, useState } from "react";
import { previewChime, unlock } from "@/lib/audio";
import {
  defaults,
  initial,
  parseData,
  tones,
  type Data,
  type Settings,
} from "@/lib/timeflow";
import { change, snapshot } from "@/lib/store";
import { PrayerSchedule } from "./PrayerSchedule";
type Props = {
  showShortcuts: boolean;
  data: Data;
  ask: (message: string, yes: () => void) => void;
  message: (s: string) => void;
  install: () => void;
};
export function Preferences({ showShortcuts, data, ask, message, install }: Props) {
  const s = data.settings,
    t = (a: string, b: string) => (s.lang === "id" ? a : b);
  const [tab, setTab] = useState(showShortcuts ? 5 : 0),
    file = useRef<HTMLInputElement>(null);
  const update = <K extends keyof Settings>(k: K, value: Settings[K]) =>
    change((d) => ({ ...d, settings: { ...d.settings, [k]: value } }));
  const toggle = (k: keyof Settings, label: string) => (
    <label className="switch-row">
      {label}
      <input
        type="checkbox"
        checked={Boolean(s[k])}
        onChange={(e) => {
          if (k === "sound") unlock();
          update(k, e.target.checked);
        }}
      />
    </label>
  );
  const select = (
    k: keyof Settings,
    label: string,
    values: string[],
    labels = values,
  ) => (
    <label>
      {label}
      <select value={String(s[k])} onChange={(e) => update(k, e.target.value)}>
        {values.map((v, i) => (
          <option key={v} value={v}>
            {labels[i]}
          </option>
        ))}
      </select>
    </label>
  );
  const range = (k: "brightness" | "volume", label: string, min: number) => (
    <label>
      {label} · {s[k]}%
      <input
        type="range"
        min={min}
        max={100}
        value={s[k]}
        onChange={(e) => update(k, Number(e.target.value))}
      />
    </label>
  );
  const read = async (f?: File) => {
    if (!f) return;
    try {
      if (f.size > 8000000) throw Error();
      const imported = parseData(await f.text());
      ask(
        t(
          "Ganti data lokal dengan cadangan ini?",
          "Replace local data with this backup?",
        ) +
          " " +
          imported.templates.length +
          " template · " +
          imported.history.length +
          " " +
          t("riwayat", "history entries") +
          " · " +
          (imported.run ? 1 : 0) +
          " " +
          t("jadwal aktif", "active schedules"),
        () => change(() => imported),
      );
    } catch {
      message(
        t(
          "File atau versi cadangan tidak valid.",
          "Invalid backup file or version.",
        ),
      );
    }
  };
  return (
    <>
      <div className="tabs">
        {[
          t("Tampilan", "Appearance"),
          t("Suara", "Sound"),
          t("Layar", "Display"),
          t("Jadwal salat", "Prayer times"),
          "Data",
          t("Pintasan", "Shortcuts"),
        ].map((x, i) => (
          <button key={i} aria-pressed={i === tab} onClick={() => setTab(i)}>
            {x}
          </button>
        ))}
      </div>
      <div key={tab} className={tab === 0 ? "form-stack appearance-grid" : "form-stack"}>
        {tab === 5 && (
          <>
            <h3>{t("Pintasan keyboard", "Keyboard shortcuts")}</h3>
            {[
              ["F", t("Mode fokus", "Focus mode")],
              ["S", t("Jadwal", "Schedule")],
              ["M", t("Aktifkan atau matikan suara", "Toggle sound")],
              ["H", t("Pintasan", "Shortcuts")],
              ["Esc", t("Tutup", "Close")],
            ].map(([key, label]) => (
              <div className="switch-row" key={key}>
                {label}
                <kbd>{key}</kbd>
              </div>
            ))}
          </>
        )}
        {tab === 0 && (
          <>
            {select(
              "lang",
              t("Bahasa", "Language"),
              ["id", "en"],
              ["Indonesia", "English"],
            )}
            {select(
              "theme",
              t("Tema", "Theme"),
              ["black", "gray"],
              ["Pure Black", "Dark Gray"],
            )}
            {select(
              "size",
              t("Ukuran jam", "Clock size"),
              ["small", "normal", "large"],
              [t("Kecil", "Small"), "Normal", t("Besar", "Large")],
            )}
            {select("font", "Font", ["sans", "mono"], ["Geist", "Geist Mono"])}
            {select(
              "dateStyle",
              t("Format tanggal", "Date format"),
              ["long", "short"],
              [t("Panjang", "Long"), t("Pendek", "Short")],
            )}
            {range("brightness", t("Kecerahan", "Brightness"), 40)}
            {toggle("hour12", t("Format 12 jam", "12-hour format"))}
            {toggle("percentage", t("Persentase sesi", "Session percentage"))}
            {toggle("date", t("Tampilkan tanggal", "Show date"))}
            {toggle("progress", t("Progres sesi", "Session progress"))}
            {toggle("upcoming", t("Aktivitas berikutnya", "Upcoming activity"))}
          </>
        )}
        {tab === 1 && (
          <>
            {toggle("sound", t("Suara notifikasi", "Notification sounds"))}
            {toggle("startSound", t("Dering saat mulai", "Chime at start"))}
            {range("volume", "Volume", 0)}
            {select("tone", t("Dering sesi", "Session chime"), tones)}
            {select("finish", t("Dering selesai", "Completion chime"), tones)}
            <button
              className="secondary"
              onClick={async () => {
                const result = await previewChime(s);
                message(result === "played"
                  ? t("Suara uji diputar.", "Playing the test sound.")
                  : result === "silent"
                    ? t("Periksa volume dan dering.", "Check the volume and chime.")
                    : t("Audio tidak tersedia di browser ini.", "Audio is unavailable in this browser."));
              }}
            >
              {t("Pratinjau suara", "Preview sound")}
            </button>
            <p>
              {t(
                "Dering membutuhkan interaksi awal dan dapat dibatasi saat tab ditutup atau perangkat tidur.",
                "Chimes require an initial interaction. A closed tab or sleeping device can silence them.",
              )}
            </p>
          </>
        )}
        {tab === 2 && (
          <>
            {toggle(
              "awake",
              t(
                "Jaga layar menyala saat fokus",
                "Keep screen awake during focus",
              ),
            )}
            {toggle(
              "autoHide",
              t("Sembunyikan kontrol otomatis", "Auto-hide controls"),
            )}
            {toggle(
              "hideCursor",
              t("Sembunyikan kursor saat diam", "Hide idle cursor"),
            )}
            {toggle("reduced", t("Kurangi animasi", "Reduce motion"))}
            <button className="secondary" onClick={install}>
              {t("Instal TimeFlow", "Install TimeFlow")}
            </button>
          </>
        )}
        {tab === 3 && (
          <PrayerSchedule s={s} selectCity={(value) => update("prayerCity", value)} />
        )}
        {tab === 4 && (
          <>
            <h3>{t("Cadangan lokal", "Local backup")}</h3>
            <p>
              {t(
                "Data tersimpan di browser ini. Gunakan file JSON untuk memindahkan jadwal ke perangkat lain.",
                "Data stays in this browser. Use a JSON backup to transfer schedules to another device.",
              )}
            </p>
            <button
              className="secondary"
              onClick={() => {
                const url = URL.createObjectURL(
                  new Blob([JSON.stringify(snapshot(), null, 2)], {
                    type: "application/json",
                  }),
                );
                const a = document.createElement("a");
                a.href = url;
                a.download = "timeflow-backup.json";
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
            >
              {t("Ekspor JSON", "Export JSON")}
            </button>
            <button className="secondary" onClick={() => file.current?.click()}>
              {t("Impor cadangan", "Import backup")}
            </button>
            <input
              hidden
              ref={file}
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                void read(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {[
              [
                t("Hapus riwayat", "Clear history"),
                () => change((d) => ({ ...d, history: [] })),
              ],
              [
                t("Reset pengaturan", "Reset settings"),
                () => change((d) => ({ ...d, settings: defaults })),
              ],
              [
                t("Reset semua data", "Reset all data"),
                () => change(() => structuredClone(initial)),
              ],
            ].map(([label, fn]) => (
              <button
                key={String(label)}
                className="text-btn danger"
                onClick={() => ask(String(label) + "?", fn as () => void)}
              >
                {String(label)}
              </button>
            ))}
            <p>
              TimeFlow 1.0 ·{" "}
              {t(
                "Jam digital dan perencana waktu personal.",
                "Personal clock and time planner.",
              )}
            </p>
          </>
        )}
      </div>
    </>
  );
}
