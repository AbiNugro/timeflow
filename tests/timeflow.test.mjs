import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  parseData,
  presets,
  timeline,
  totalSeconds,
  position,
  archive,
  shortTime,
  defaults,
} from "../lib/timeflow.ts";
const run = { ...presets[1], start: new Date(2026, 4, 3, 23, 45).getTime() };
const blocks = timeline(run);
test("sequential blocks cross midnight without drift", () => {
  assert.equal(totalSeconds(run), 3600);
  assert.equal(blocks[1].start, blocks[0].end);
  assert.equal(new Date(blocks[1].start).getDate(), 4);
});
test("exclusive boundaries and upcoming state", () => {
  assert.equal(position(run, run.start - 1).active, undefined);
  assert.equal(position(run, run.start - 1).next.index, 0);
  assert.equal(position(run, blocks[1].start).active.index, 1);
});
test("progress and remaining use absolute time", () => {
  const p = position(run, run.start + 750000);
  assert.equal(p.progress, 0.5);
  assert.equal(p.remaining, 750000);
});
test("restoring a running schedule skips elapsed activities", () => {
  const saved = parseData(JSON.stringify({ ...initial, run }));
  assert.equal(position(saved.run, run.start + 31 * 60000).active.index, 2);
});
test("completion archives once", () => {
  const end = run.start + 3600000;
  assert.ok(position(run, end).done);
  const d = archive({ ...initial, run }, "completed", end + 9000);
  assert.equal(d.history[0].stopped, end);
  assert.equal(archive(d, "completed", end).history.length, 1);
});
test("seconds-only timers survive storage and end at the exact second", () => {
  const timer = { ...run, blocks: [{ name: "Timer", minutes: 0, seconds: 45, category: "Work" }] };
  const saved = parseData(JSON.stringify({ ...initial, run: timer }));
  const end = timer.start + 45000;
  assert.equal(totalSeconds(saved.run), 45);
  assert.equal(position(saved.run, end - 1).remaining, 1);
  assert.ok(position(saved.run, end).done);
  assert.equal(archive(saved, "completed", end + 900).history[0].stopped, end);
});
test("refuses incompatible files, duplicate ids and invalid settings", () => {
  for (const d of [
    { ...initial, version: 4 },
    { ...initial, templates: [presets[0], presets[0]] },
    { ...initial, settings: { ...defaults, volume: 110 } },
    { ...initial, run: { ...run, blocks: [] } },
  ])
    assert.throws(() => parseData(JSON.stringify(d)));
});
test("missing preference fields migrate to defaults", () =>
  assert.deepEqual(
    parseData(JSON.stringify({ ...initial, settings: { lang: "en" } }))
      .settings,
    { ...defaults, lang: "en" },
  ));
test("local 12/24 hour display", () => {
  assert.match(shortTime(run.start, defaults), /23:45/);
  assert.match(
    shortTime(run.start, { ...defaults, lang: "en", hour12: true }),
    /11:45.*PM/i,
  );
});
