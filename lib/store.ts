import { initial, parseData, type Data } from "./timeflow";
const key = "timeflow:workspace";
let data = initial;
let lastSaved: string | null = null;
const subs = new Set<() => void>();
export function load() {
  try {
    const raw = localStorage.getItem(key);
    data = raw ? parseData(raw) : initial;
    lastSaved = raw;
  } catch {
    window.dispatchEvent(new Event("timeflow:storage-error"));
  }
  subs.forEach((fn) => fn());
}
export function subscribe(fn: () => void) {
  subs.add(fn);
  if (subs.size === 1) {
    load();
    window.addEventListener("storage", sync);
  }
  return () => {
    subs.delete(fn);
    if (!subs.size) window.removeEventListener("storage", sync);
  };
}
function sync(e: StorageEvent) {
  if (!e.key || e.key === key) load();
}
export const snapshot = () => data;
export const serverSnapshot = () => initial;
export function change(update: (v: Data) => Data) {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== lastSaved) {
      data = raw ? parseData(raw) : initial;
      lastSaved = raw;
    }
  } catch {}
  data = update(data);
  try {
    const raw = JSON.stringify(data);
    localStorage.setItem(key, raw);
    lastSaved = raw;
  } catch {
    window.dispatchEvent(new Event("timeflow:storage-error"));
  }
  subs.forEach((fn) => fn());
}
