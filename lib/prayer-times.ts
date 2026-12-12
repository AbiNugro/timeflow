import { prayerCityIdPattern } from "./timeflow";

export const prayerNames = {
  subuh: ["Subuh", "Fajr"],
  dzuhur: ["Zuhur", "Dhuhr"],
  ashar: ["Asar", "Asr"],
  maghrib: ["Magrib", "Maghrib"],
  isya: ["Isya", "Isha"],
} as const;

type Prayer = keyof typeof prayerNames;
const prayers = Object.keys(prayerNames) as Prayer[];
const dayMs = 86_400_000;
const hourMs = 3_600_000;
const clockPattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

export type PrayerCity = { id: string; lokasi: string };
export type PrayerTime = { prayer: Prayer; at: number };

export const prayerZones = {
  7: { name: "WIB", timeZone: "Asia/Jakarta" },
  8: { name: "WITA", timeZone: "Asia/Makassar" },
  9: { name: "WIT", timeZone: "Asia/Jayapura" },
} as const;
export type PrayerOffset = keyof typeof prayerZones;

type PrayerMonth = {
  offset: PrayerOffset;
  days: Record<string, PrayerTime[]>;
};

export function parsePrayerCities(data: unknown) {
  if (!Array.isArray(data) || data.length === 0) throw Error("Prayer cities");
  const cities = data.filter((city): city is PrayerCity =>
    record(city) && typeof city.id === "string" && prayerCityIdPattern.test(city.id) &&
    typeof city.lokasi === "string" && Boolean(city.lokasi.trim()),
  );
  if (cities.length === 0) throw Error("Prayer cities");
  return cities.sort((a, b) => a.lokasi.localeCompare(b.lokasi, "id"));
}

function provinceOffset(province: string): PrayerOffset {
  const name = province.trim().toUpperCase();
  if (/^(MALUKU|PAPUA)\b/.test(name)) return 9;
  if (/^(BALI|NUSA TENGGARA|SULAWESI|GORONTALO|KALIMANTAN (SELATAN|TIMUR|UTARA))\b/.test(name)) return 8;
  return 7;
}

export function parsePrayerMonth(data: unknown): PrayerMonth {
  if (!record(data) || typeof data.prov !== "string" || !data.prov.trim() || !record(data.jadwal)) {
    throw Error("Prayer schedule");
  }
  const offset = provinceOffset(data.prov);
  const days: PrayerMonth["days"] = {};
  for (const [date, row] of Object.entries(data.jadwal)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !record(row)) continue;
    const times = prayers.flatMap((prayer) => {
      const time = row[prayer];
      if (typeof time !== "string" || !clockPattern.test(time)) return [];
      const at = Date.parse(`${date}T${time}:00+0${offset}:00`);
      return Number.isFinite(at) ? [{ prayer, at }] : [];
    });
    if (times.length === prayers.length && times.every(({ at }, i) => i === 0 || at > times[i - 1].at)) {
      days[date] = times;
    }
  }
  if (Object.keys(days).length === 0) throw Error("Prayer schedule");
  return { offset, days };
}

export function prayerDates(now: number, offset: PrayerOffset) {
  const local = now + offset * hourMs;
  return {
    today: new Date(local).toISOString().slice(0, 10),
    tomorrow: new Date(local + dayMs).toISOString().slice(0, 10),
  };
}
