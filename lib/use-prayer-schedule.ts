import { useEffect, useState } from "react";
import { prayerCityIdPattern } from "./timeflow";
import {
  parsePrayerCities,
  parsePrayerMonth,
  prayerDates,
  prayerZones,
} from "./prayer-times";

const api = "https://api.myquran.com/v3/sholat";
const cacheKey = "timeflow:prayer-schedules";

type CachedPrayerData = [path: string, data: unknown];
type RequestState<T> = { path: string; attempt: number; data: T | null };

function readCache(): CachedPrayerData[] {
  try {
    const cache: unknown = JSON.parse(localStorage.getItem(cacheKey) ?? "[]");
    if (Array.isArray(cache)) return cache.filter((entry) => Array.isArray(entry) && entry.length === 2);
  } catch {}
  return [];
}

async function request<T>(
  path: string,
  parse: (data: unknown) => T,
  signal: AbortSignal,
  refresh: boolean,
) {
  const cached = readCache().find(([key]) => key === path);
  if (cached && !refresh) {
    try {
      return parse(cached[1]);
    } catch {}
  }
  const response = await fetch(api + path, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
  });
  if (!response.ok) throw Error("Prayer API");
  const { status, data } = await response.json();
  if (status !== true) throw Error("Prayer API");
  const parsed = parse(data);
  signal.throwIfAborted();
  try {
    const entries = readCache().filter(([key]) => key !== path);
    localStorage.setItem(cacheKey, JSON.stringify([[path, data], ...entries].slice(0, 6)));
  } catch {}
  return parsed;
}

function usePrayerResource<T>(path: string, parse: (data: unknown) => T, attempt: number) {
  const [result, setResult] = useState<RequestState<T> | null>(null);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    void request(path, parse, controller.signal, attempt > 0).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ path, attempt, data });
      },
      () => {
        if (!controller.signal.aborted) setResult({ path, attempt, data: null });
      },
    );
    return () => controller.abort();
  }, [path, parse, attempt]);
  const current = result?.path === path && result.attempt === attempt ? result : null;
  return { data: current?.data ?? null, loading: Boolean(path) && !current };
}

export function usePrayerCities(attempt: number) {
  return usePrayerResource("/kabkota/all", parsePrayerCities, attempt);
}

export function usePrayerSchedule(city: string, now: number | null, attempt = 0) {
  // Start with the WIB month. On the last day, the next month may already
  // have started for the selected city, or contain tomorrow's first prayer.
  const anchor = now !== null && prayerCityIdPattern.test(city) ? prayerDates(now, 7) : null;
  const month = anchor?.today.slice(0, 7) ?? "";
  const nextMonth = anchor?.tomorrow.slice(0, 7);
  const first = usePrayerResource(month ? `/jadwal/${city}/${month}` : "", parsePrayerMonth, attempt);
  const second = usePrayerResource(
    nextMonth && nextMonth !== month ? `/jadwal/${city}/${nextMonth}` : "",
    parsePrayerMonth,
    attempt,
  );
  const offset = first.data?.offset ?? second.data?.offset ?? 7;
  const dates = anchor && now !== null ? prayerDates(now, offset) : null;
  const timesOn = (date: string) => first.data?.days[date] ?? second.data?.days[date];
  const today = dates ? timesOn(dates.today) : undefined;
  const upcoming = today && dates && now !== null
    ? today.find(({ at }) => at > now) ?? timesOn(dates.tomorrow)?.[0]
    : undefined;
  return {
    today,
    upcoming,
    zone: prayerZones[offset],
    loading: first.loading || (Boolean(dates && dates.today.slice(0, 7) !== month) && second.loading),
  };
}
