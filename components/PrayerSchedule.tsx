import { useState } from "react";
import { prayerNames, prayerZones, type PrayerTime } from "@/lib/prayer-times";
import { shortTime, type Settings } from "@/lib/timeflow";
import { useClockTime } from "@/lib/use-clock-time";
import { usePrayerCities, usePrayerSchedule } from "@/lib/use-prayer-schedule";

type Zone = (typeof prayerZones)[keyof typeof prayerZones];

function UpcomingPrayer({ next, now, s, zone, onClock = false }: {
  next: PrayerTime;
  now: number;
  s: Settings;
  zone: Zone;
  onClock?: boolean;
}) {
  const id = s.lang === "id";
  const remaining = Math.ceil((next.at - now) / 1000);
  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor(remaining / 60) % 60;
  const seconds = remaining % 60;
  const prayerTime = (
    <>
      <strong>{prayerNames[next.prayer][id ? 0 : 1]}</strong>{" "}
      <time dateTime={new Date(next.at).toISOString()}>
        {shortTime(next.at, s, zone.timeZone)} {zone.name}
      </time>
    </>
  );
  if (onClock) {
    const countdown = [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
    return (
      <div className="prayer-upcoming">
        <p className="prayer-countdown" role="timer" aria-label={id ? "Hitung mundur salat" : "Prayer countdown"}>
          {countdown}
        </p>
        <p>{prayerTime}</p>
      </div>
    );
  }
  const countdown = [
    hours ? `${hours} ${id ? "jam" : "h"}` : "",
    minutes ? `${minutes} ${id ? "menit" : "min"}` : "",
    `${seconds} ${id ? "detik" : "sec"}`,
  ].filter(Boolean).join(" ");
  return (
    <p className="prayer-upcoming">
      {prayerTime}{" · "}{id ? `${countdown} lagi` : `in ${countdown}`}
    </p>
  );
}

export function ClockPrayer({ now, s }: { now: number | null; s: Settings }) {
  const { upcoming, zone } = usePrayerSchedule(s.prayerCity, now);
  return now !== null && upcoming
    ? <UpcomingPrayer next={upcoming} zone={zone} now={now} s={s} onClock />
    : null;
}

function DailyPrayerTimes({ s }: { s: Settings }) {
  const id = s.lang === "id";
  const now = useClockTime();
  const [attempt, retry] = useState(0);
  const { today, upcoming, zone, loading } = usePrayerSchedule(s.prayerCity, now, attempt);
  if (now === null || (loading && !today)) {
    return <p role="status">{id ? "Memuat jadwal salat…" : "Loading prayer times…"}</p>;
  }
  if (!today) {
    return (
      <div className="prayer-load-error">
        <p className="error" role="status">{id ? "Jadwal salat belum tersedia." : "Prayer times are unavailable."}</p>
        <button className="secondary" type="button" onClick={() => retry(attempt + 1)}>
          {id ? "Muat ulang jadwal" : "Reload prayer times"}
        </button>
      </div>
    );
  }
  const date = new Intl.DateTimeFormat(id ? "id-ID" : "en", {
    dateStyle: "full",
    timeZone: zone.timeZone,
  }).format(now);
  return (
    <section className="prayer-day" aria-labelledby="prayer-day-title">
      <h3 id="prayer-day-title">{date} · {zone.name}</h3>
      <dl>
        {today.map(({ prayer, at }) => (
          <div key={prayer} className={upcoming?.at === at ? "prayer-next-row" : undefined}>
            <dt>{prayerNames[prayer][id ? 0 : 1]}</dt>
            <dd><time dateTime={new Date(at).toISOString()}>{shortTime(at, s, zone.timeZone)}</time></dd>
          </div>
        ))}
      </dl>
      {upcoming && <UpcomingPrayer next={upcoming} zone={zone} now={now} s={s} />}
    </section>
  );
}

export function PrayerSchedule({ s, selectCity }: { s: Settings; selectCity: (value: string) => void }) {
  const id = s.lang === "id";
  const [query, setQuery] = useState("");
  const [attempt, retry] = useState(0);
  const { data: cities, loading } = usePrayerCities(attempt);
  const search = query.trim().toLocaleLowerCase("id");
  const matching = cities?.filter(({ lokasi }) => lokasi.toLocaleLowerCase("id").includes(search)) ?? [];
  const selected = cities?.find(({ id }) => id === s.prayerCity);
  return (
    <>
      {cities ? (
        <>
          <label>
            {id ? "Cari kota atau kabupaten" : "Search cities or regencies"}
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <label>
            {id ? "Kota atau kabupaten" : "City or regency"}
            <select value={selected?.id ?? ""} onChange={(e) => {
              selectCity(e.target.value);
              setQuery("");
            }}>
              <option value="">{id ? "Pilih lokasi" : "Choose a location"}</option>
              {selected && !matching.includes(selected) && <option value={selected.id}>{selected.lokasi}</option>}
              {matching.map(({ id, lokasi }) => <option key={id} value={id}>{lokasi}</option>)}
            </select>
          </label>
          {matching.length === 0 && <p role="status">{id ? "Lokasi tidak ditemukan." : "No locations found."}</p>}
        </>
      ) : loading ? (
        <p role="status">{id ? "Memuat daftar lokasi…" : "Loading locations…"}</p>
      ) : (
        <div className="prayer-load-error">
          <p className="error" role="status">{id ? "Daftar lokasi belum tersedia." : "Locations are unavailable."}</p>
          <button className="secondary" type="button" onClick={() => retry(attempt + 1)}>
            {id ? "Muat ulang lokasi" : "Reload locations"}
          </button>
        </div>
      )}
      {s.prayerCity && <DailyPrayerTimes key={s.prayerCity} s={s} />}
      <p className="prayer-source">
        {id ? "Data Bimas Islam Kemenag RI melalui " : "Data from Indonesia’s Ministry of Religious Affairs via "}
        <a href="https://api.myquran.com/" target="_blank" rel="noreferrer">myQuran</a>
      </p>
    </>
  );
}
