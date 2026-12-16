import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
let browser, server, base;
before(async () => {
  server = spawn(process.execPath, ["scripts/serve.mjs"], {
    env: { ...process.env, PORT: "0" },
    windowsHide: true,
  });
  const [buffer] = await once(server.stdout, "data");
  base = buffer.toString().trim().split(" ").at(-1);
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.kill();
});
async function visit(size = { width: 1365, height: 840 }) {
  const ctx = await browser.newContext({
    viewport: size,
    timezoneId: "Asia/Jakarta",
  });
  const p = await ctx.newPage();
  await p.goto(base);
  await p.waitForFunction(() =>
    /\d/.test(document.querySelector("h1")?.textContent || ""),
  );
  return { ctx, p };
}
async function navItem(p, name) {
  await p.getByRole("button", { name, exact: true }).click();
}
async function openTemplate(p, name) {
  await navItem(p, "Pustaka");
  await p.getByRole("dialog")
    .locator(".library-entry")
    .filter({ has: p.getByRole("heading", { name, exact: true }) })
    .getByRole("button", { name: "Gunakan", exact: true })
    .click();
}
async function openScheduleEditor(p) {
  await p.getByRole("button", { name: "Buat jadwal", exact: true }).click();
  await p.getByText("Kustom", { exact: true }).click();
}
test("layout remains in viewport and focus controls work", async () => {
  const { ctx, p } = await visit();
  try {
    await p.clock.install({ time: new Date("2026-12-11T12:34:50+07:00") });
    await p.clock.pauseAt(new Date("2026-12-11T12:34:56.500+07:00"));
    await p.getByRole("heading", { name: "12:34:56" }).waitFor();
    await p.clock.runFor(1000);
    await p.getByRole("heading", { name: "12:34:57" }).waitFor();
    await p.clock.resume();
    for (const [name, width, height] of [
      ["desktop", 1365, 840],
      ["tablet", 768, 1024],
      ["mobile", 390, 844],
      ["landscape", 844, 390],
      ["small", 320, 640],
    ]) {
      await p.setViewportSize({ width, height });
      await p.evaluate(() => document.fonts.ready);
      assert.ok(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
        name,
      );
      if (process.env.TIMEFLOW_EVIDENCE) {
        await mkdir(process.env.TIMEFLOW_EVIDENCE, { recursive: true });
        await p.screenshot({
          path: join(process.env.TIMEFLOW_EVIDENCE, name + ".png"),
          fullPage: true,
        });
      }
    }
    await p.getByRole("button", { name: "Mode fokus", exact: true }).click();
    await p.waitForSelector(".workspace.focused");
    assert.ok(await p.evaluate(() => !!document.fullscreenElement));
    assert.equal(await p.locator(".focus-schedule-end").count(), 0);
    await p.mouse.move(10, 10);
    assert.equal(await p.getByRole("navigation").count(), 0);
    await p.getByRole("button", { name: "Keluar layar penuh" }).click();
    await p.waitForSelector(".workspace:not(.focused)");
    await p.evaluate(() => {
      document.documentElement.requestFullscreen = async () => {
        throw Error("unavailable");
      };
    });
    await p.keyboard.press("f");
    await p.waitForSelector(".workspace.focused");
    assert.equal(await p.evaluate(() => document.fullscreenElement), null);
    await p.keyboard.press("Escape");
    await p.waitForSelector(".workspace:not(.focused)");
    await p.keyboard.press("h");
    await p.getByRole("dialog").waitFor();
    await p.keyboard.press("Escape");
  } finally {
    await ctx.close();
  }
});
test("scrollable views keep the header and settings tabs in place", async () => {
  const { ctx, p } = await visit({ width: 1200, height: 560 });
  try {
    const bar = p.locator(".bar-inner");
    const initial = await bar.boundingBox();
    await p.getByRole("button", { name: "Buat jadwal", exact: true }).click();
    await p.getByText("Kustom", { exact: true }).click();
    assert.ok(await p.evaluate(() => document.documentElement.scrollHeight > innerHeight));
    assert.deepEqual(await bar.boundingBox(), initial);
    await p.keyboard.press("Escape");
    await navItem(p, "Pengaturan");
    const tabs = p.locator(".tabs");
    const bounds = await tabs.boundingBox();
    for (const name of ["Data", "Pintasan", "Tampilan"]) {
      await p.getByRole("button", { name, exact: true }).click();
      assert.deepEqual(await tabs.boundingBox(), bounds);
    }
  } finally {
    await ctx.close();
  }
});
test("navigation and settings shortcuts work on mobile", async () => {
  const { ctx, p } = await visit({ width: 320, height: 640 });
  try {
    const nav = p.getByRole("navigation", { name: "Utama" });
    assert.equal(await nav.getByRole("button").count(), 3);
    assert.ok(await nav.evaluate(el => el.getBoundingClientRect().right <= innerWidth));
    await navItem(p, "Pengaturan");
    await p.getByRole("button", { name: "Pintasan", exact: true }).click();
    await p.getByRole("heading", { name: "Pintasan keyboard" }).waitFor();
    await p.keyboard.press("Escape");
    await p.getByRole("dialog").waitFor({ state: "hidden" });
    await p.keyboard.press("h");
    await p.getByRole("heading", { name: "Pintasan keyboard" }).waitFor();
  } finally {
    await ctx.close();
  }
});
test("the running schedule can be cancelled from the clock and focus mode", async () => {
  const { ctx, p } = await visit({ width: 320, height: 640 });
  try {
    await p.getByRole("button", { name: "Buat jadwal", exact: true }).click();
    assert.equal(await p.getByRole("checkbox", { name: "Suara alarm" }).count(), 0);
    await p.getByRole("button", { name: "Mulai timer", exact: true }).click();
    const cancel = p.getByRole("button", { name: "Batalkan jadwal", exact: true });
    await cancel.click();
    await p.getByRole("dialog").getByRole("button", { name: "Batal", exact: true }).last().click();
    await p.getByRole("timer").waitFor();
    await p.keyboard.press("f");
    await p.waitForSelector(".workspace.focused");
    await cancel.click();
    await p.getByRole("button", { name: "Ya, batalkan jadwal", exact: true }).click();
    await cancel.waitFor({ state: "hidden" });
    const data = await p.evaluate(() => JSON.parse(localStorage.getItem("timeflow:workspace")));
    assert.equal(data.run, null);
    assert.equal(data.history[0].status, "cancelled");
  } finally {
    await ctx.close();
  }
});
test("history can replay an exact timer or start it with an edited duration", async () => {
  const { ctx, p } = await visit({ width: 320, height: 640 });
  try {
    assert.deepEqual(await p.getByRole("button").allTextContents(), ["Pustaka", "Riwayat", "Pengaturan", "Mode fokus", "Buat jadwal"]);
    await p.clock.install();
    await p.getByRole("button", { name: "Buat jadwal", exact: true }).click();
    await p.getByLabel("Menit", { exact: true }).fill("1");
    await p.getByLabel("Detik", { exact: true }).fill("33");
    await p.getByRole("button", { name: "Mulai timer", exact: true }).click();
    await p.getByRole("timer").waitFor();
    const run = await p.evaluate(() => JSON.parse(localStorage.getItem("timeflow:workspace")).run);
    await p.reload();
    await p.getByRole("timer").waitFor();
    await p.clock.setSystemTime(new Date(run.start + 60000));
    await p.clock.runFor(1100);
    await p.getByRole("timer").filter({ hasText: /^00:(32|33)$/ }).waitFor();
    await p.clock.setSystemTime(new Date(run.start + 93000));
    await p.clock.runFor(1100);
    await p.getByRole("button", { name: "Buat jadwal", exact: true }).waitFor();
    const history = await p.evaluate(() => JSON.parse(localStorage.getItem("timeflow:workspace")).history);
    assert.equal(history[0].status, "completed");
    assert.equal(history[0].stopped - run.start, 93000);
    const restart = new Date(history[0].stopped + 60000);
    await p.clock.setFixedTime(restart);
    await openScheduleEditor(p);
    await p.getByLabel("Nama jadwal", { exact: true }).fill("Draf lain");
    await p.getByRole("button", { name: "Kembali ke jam", exact: true }).click();
    await navItem(p, "Riwayat");
    await p.getByRole("button", { name: "Pakai lagi Timer", exact: true }).click();
    await p.getByRole("dialog").waitFor({ state: "hidden" });
    await p.getByRole("timer").filter({ hasText: /^01:33$/ }).waitFor();
    const replay = await p.evaluate(() => JSON.parse(localStorage.getItem("timeflow:workspace")));
    assert.equal(replay.run.start, restart.getTime());
    assert.notEqual(replay.run.id, run.id);
    assert.deepEqual(replay.run.blocks, run.blocks);
    assert.deepEqual(replay.history, history);
    assert.equal(replay.draft.name, "Draf lain");

    await navItem(p, "Riwayat");
    await p.getByRole("button", { name: "Pakai lagi Timer", exact: true }).click();
    const confirmation = p.getByRole("dialog", { name: "Konfirmasi" });
    await confirmation.getByText("Ganti jadwal yang sedang berjalan?").waitFor();
    await confirmation.getByRole("button", { name: "Batal", exact: true }).last().click();
    const currentId = await p.evaluate(() => JSON.parse(localStorage.getItem("timeflow:workspace")).run.id);
    assert.equal(currentId, replay.run.id);

    const editDuration = p.getByRole("button", { name: "Edit durasi Timer", exact: true });
    await editDuration.click();
    await p.getByRole("heading", { name: "Edit durasi", exact: true }).waitFor();
    const minutes = p.getByRole("spinbutton", { name: "Durasi (menit)" });
    const seconds = p.getByRole("spinbutton", { name: "Detik" });
    assert.equal(await minutes.inputValue(), "1");
    assert.equal(await seconds.inputValue(), "33");
    await seconds.fill("10");
    await p.getByRole("button", { name: "Kembali ke riwayat" }).click();
    await editDuration.click();
    assert.equal(await seconds.inputValue(), "33");

    await minutes.fill("0");
    await seconds.fill("42");
    await p.getByRole("button", { name: "Mulai jadwal", exact: true }).click();
    await confirmation.getByRole("button", { name: "Lanjutkan" }).click();
    await p.getByRole("timer").filter({ hasText: /^00:42$/ }).waitFor();
    const updated = await p.evaluate(() => JSON.parse(localStorage.getItem("timeflow:workspace")));
    assert.notEqual(updated.run.id, currentId);
    assert.deepEqual(updated.run.blocks, [{ ...run.blocks[0], minutes: 0, seconds: 42 }]);
    assert.deepEqual(updated.history.find(({ id }) => id === history[0].id), history[0]);
    assert.equal(updated.draft.name, "Draf lain");
  } finally {
    await ctx.close();
  }
});
test("settings plays a test chime and can repeat the last schedule", async () => {
  const { ctx, p } = await visit({ width: 320, height: 640 });
  try {
    const at = new Date("2026-12-11T14:00:00+07:00");
    await p.clock.setFixedTime(at);
    await navItem(p, "Pengaturan");
    await p.getByRole("button", { name: "Suara", exact: true }).click();
    await p.getByRole("checkbox", { name: "Suara notifikasi" }).uncheck();
    await p.evaluate(() => {
      window.previewNotes = 0;
      const createOscillator = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () {
        window.previewNotes++;
        return createOscillator.call(this);
      };
    });
    await p.getByRole("button", { name: "Pratinjau suara", exact: true }).click();
    await p.getByText("Suara uji diputar.", { exact: true }).waitFor();
    assert.equal(await p.evaluate(() => window.previewNotes), 6);
    assert.equal(await p.getByRole("checkbox", { name: "Suara notifikasi" }).isChecked(), false);
    await p.keyboard.press("Escape");
    await p.getByRole("button", { name: "Buat jadwal", exact: true }).click();

    await p.getByLabel("Menit", { exact: true }).fill("0");
    await p.getByLabel("Detik", { exact: true }).fill("15");
    await p.getByRole("button", { name: "Mulai timer", exact: true }).click();
    await p.getByRole("timer").waitFor();
    await p.clock.setFixedTime(new Date(at.getTime() + 15000));
    await p.getByRole("button", { name: "Buat jadwal", exact: true }).click();
    await p.getByText("Terakhir dipakai", { exact: true }).waitFor();
    await p.getByRole("button", { name: "Pakai lagi", exact: true }).click();
    await p.getByRole("timer").filter({ hasText: /^00:15$/ }).waitFor();
  } finally {
    await ctx.close();
  }
});
test("a paused schedule survives reload, then shifts its end and announces the next session", async () => {
  const { ctx, p } = await visit({ width: 320, height: 640 });
  try {
    const at = new Date("2026-12-11T14:00:00+07:00");
    await p.clock.setFixedTime(at);
    await openTemplate(p, "Balanced Study");
    await p.getByRole("button", { name: "Mulai jadwal", exact: true }).click();
    await p.getByRole("timer").waitFor();
    await p.clock.setFixedTime(new Date(at.getTime() + 10 * 60000));
    await p.getByRole("timer").filter({ hasText: /^15:00$/ }).waitFor();
    await p.getByRole("button", { name: "Jeda", exact: true }).click();
    await p.clock.setFixedTime(new Date(at.getTime() + 27 * 60000));
    await p.reload();
    await p.getByRole("timer").filter({ hasText: /^15:00$/ }).waitFor();
    await p.getByRole("button", { name: "Mode fokus", exact: true }).click();
    await p.getByText("Jadwal dijeda", { exact: true }).waitFor();
    await p.getByRole("button", { name: "Lanjutkan", exact: true }).click();
    await p.getByText("Jadwal selesai pukul 15:17", { exact: true }).waitFor();
    assert.equal(await p.getByRole("timer").textContent(), "15:00");
    await p.clock.setFixedTime(new Date(at.getTime() + 42 * 60000));
    await p.getByRole("status").filter({ hasText: "Study Session 1 selesai · Berikutnya Break" }).waitFor();
    await p.getByRole("timer").filter({ hasText: /^05:00$/ }).waitFor();
  } finally {
    await ctx.close();
  }
});
test("Pomodoro can start directly from the schedule setup on mobile", async () => {
  const { ctx, p } = await visit({ width: 320, height: 640 });
  try {
    await p.getByRole("button", { name: "Buat jadwal", exact: true }).click();
    await p.getByRole("heading", { name: "Buat jadwal", exact: true }).waitFor();
    assert.equal(await p.getByRole("dialog").count(), 0);
    await p.getByRole("button", { name: "Kembali ke jam", exact: true }).click();
    await p.locator(".clock").waitFor();
    await p.getByRole("button", { name: "Buat jadwal", exact: true }).click();
    const timerMode = p.getByRole("radio", { name: "Timer", exact: true });
    assert.ok(await timerMode.isChecked());
    await timerMode.press("ArrowRight");
    assert.ok(await p.getByRole("radio", { name: "Pomodoro", exact: true }).isChecked());
    assert.equal(await p.getByRole("button", { name: "Mulai timer", exact: true }).count(), 0);
    const patterns = p.getByRole("group", { name: "Pola fokus dan istirahat" });
    assert.ok(await patterns.getByRole("radio", { name: /25 menit fokus/ }).isChecked());
    await patterns.getByText("50 menit fokus").click();
    assert.ok(await patterns.getByRole("radio", { name: /50 menit fokus/ }).isChecked());
    await p.getByRole("spinbutton", { name: "Jumlah putaran" }).fill("3");
    await p.getByText("Total 180 menit", { exact: true }).waitFor();
    await p.getByRole("button", { name: "Mulai Pomodoro", exact: true }).click();
    await p.getByRole("heading", { name: "Focus 1", exact: true }).waitFor();
    const run = await p.evaluate(() =>
      JSON.parse(localStorage.getItem("timeflow:workspace")).run,
    );
    assert.deepEqual(run.blocks.map((block) => block.minutes), [50, 10, 50, 10, 50, 10]);
  } finally {
    await ctx.close();
  }
});
test("focus mode restores alarms after reload and rings at delayed boundaries", async () => {
  const { ctx, p } = await visit();
  try {
    await p.clock.install();
    await p.getByRole("button", { name: "Buat jadwal", exact: true }).click();
    await p.getByRole("button", { name: "Kembali ke jam" }).click();
    await openTemplate(p, "Balanced Study");
    await p.getByRole("button", { name: "Mulai jadwal", exact: true }).click();
    await p.getByRole("timer").waitFor();
    const start = await p.evaluate(() =>
      JSON.parse(localStorage.getItem("timeflow:workspace")).run.start,
    );
    await p.reload();
    await p.getByRole("timer").waitFor();
    await p.evaluate(() => {
      window.alarmNotes = 0;
      const createOscillator = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () {
        window.alarmNotes++;
        return createOscillator.call(this);
      };
    });
    await p.getByRole("button", { name: "Mode fokus", exact: true }).click();
    await p.waitForSelector(".workspace.focused");
    await p.clock.setSystemTime(new Date(start + 25 * 60000 + 5000));
    await p.clock.runFor(1100);
    await p.waitForFunction(() => window.alarmNotes === 6);
    await p.getByRole("timer").filter({ hasText: /^04:5[45]$/ }).waitFor();
    await p.clock.setSystemTime(new Date(start + 60 * 60000 + 5000));
    await p.clock.runFor(1100);
    await p.waitForFunction(() => window.alarmNotes === 12);
    await p.getByRole("timer").waitFor({ state: "detached" });
  } finally {
    await ctx.close();
  }
});
test("template → schedule → refresh → next session → history, without duplicate chimes", async () => {
  const { ctx, p } = await visit();
  try {
    await p.clock.install();
    await openTemplate(p, "Balanced Study");
    await p.getByRole("button", { name: "Mulai jadwal", exact: true }).click();
    await p.locator(".session h2", { hasText: "Study Session 1" }).waitFor();
    const r = await p.evaluate(
      () => JSON.parse(localStorage.getItem("timeflow:workspace")).run,
    );
    await p.reload();
    await p.locator(".session h2", { hasText: "Study Session 1" }).waitFor();
    const p2 = await ctx.newPage();
    await p2.clock.install();
    await p2.goto(base);
    await p2.locator(".session h2").waitFor();
    const expectedPeakOffsets = [0, 140, 1000, 1140, 2000, 2140];
    function assertEndingChime(peaks) {
      assert.deepEqual(
        peaks.map(({ value }) => value),
        expectedPeakOffsets.map(() => 0.216),
      );
      assert.deepEqual(
        peaks.map(({ time }) => Math.round((time - peaks[0].time) * 1000)),
        expectedPeakOffsets,
      );
    }
    for (const page of [p, p2]) {
      await page.evaluate(() => {
        window.oscillators = 0;
        const original = AudioContext.prototype.createOscillator;
        AudioContext.prototype.createOscillator = function () {
          window.oscillators++;
          return original.call(this);
        };
        window.chimePeaks = [];
        const createGain = AudioContext.prototype.createGain;
        AudioContext.prototype.createGain = function () {
          const node = createGain.call(this);
          const ramp = node.gain.exponentialRampToValueAtTime.bind(node.gain);
          node.gain.exponentialRampToValueAtTime = (value, time) => {
            if (value > 0.0001) window.chimePeaks.push({ value, time });
            return ramp(value, time);
          };
          return node;
        };
      });
      await page.keyboard.press("m");
      await page.keyboard.press("m");
    }
    for (const page of [p, p2]) {
      await page.clock.setSystemTime(new Date(r.start + 25 * 60000));
      await page.clock.runFor(1100);
    }
    await p.locator(".session h2", { hasText: "Break" }).waitFor();
    assert.equal(
      (await p.evaluate(() => window.oscillators)) +
        (await p2.evaluate(() => window.oscillators)),
      expectedPeakOffsets.length,
    );
    const sessionPeaks = [
      ...(await p.evaluate(() => window.chimePeaks)),
      ...(await p2.evaluate(() => window.chimePeaks)),
    ];
    assertEndingChime(sessionPeaks);
    await p2.close();
    await p.bringToFront();
    const initialPeakCount = await p.evaluate(() => window.chimePeaks.length);
    await p.clock.setSystemTime(new Date(r.start + 60 * 60000));
    await p.clock.runFor(1100);
    await p.waitForFunction(
      (count) => window.chimePeaks.length === count,
      initialPeakCount + expectedPeakOffsets.length,
    );
    assertEndingChime(
      await p.evaluate((count) => window.chimePeaks.slice(count), initialPeakCount),
    );
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem("timeflow:workspace")).run === null,
    );
    const history = await p.evaluate(
      () => JSON.parse(localStorage.getItem("timeflow:workspace")).history,
    );
    assert.equal(history.length, 1);
    assert.equal(history[0].status, "completed");
    await navItem(p, "Riwayat");
    await p
      .getByText(/Balanced Study/)
      .last()
      .waitFor();
  } finally {
    await ctx.close();
  }
});
test("Pomodoro presets work alongside saved templates", async () => {
  const { ctx, p } = await visit({ width: 320, height: 640 });
  try {
    await openTemplate(p, "Balanced Study");
    await p.getByRole("heading", { name: "Editor jadwal" }).waitFor();
    await p.keyboard.press("Escape");
    await p.reload();

    await openTemplate(p, "Pomodoro 25/5");
    const durations = p.getByLabel("Durasi (menit)", { exact: true });
    await durations.first().waitFor();
    assert.deepEqual(
      await durations.evaluateAll((inputs) => inputs.map((i) => i.valueAsNumber)),
      [25, 5, 25, 5],
    );
    await p.keyboard.press("Escape");

    await navItem(p, "Pustaka");
    const library = p.getByRole("dialog");
    await library.getByRole("heading", { name: "Balanced Study" }).waitFor();
    await library
      .locator(".library-entry")
      .filter({ has: p.getByRole("heading", { name: "Pomodoro 50/10" }) })
      .getByRole("button", { name: "Gunakan", exact: true })
      .click();
    await durations.first().waitFor();
    assert.deepEqual(
      await durations.evaluateAll((inputs) => inputs.map((i) => i.valueAsNumber)),
      [50, 10, 50, 10],
    );
    await p.getByRole("button", { name: "Mulai jadwal", exact: true }).click();
    await p.locator(".session h2", { hasText: "Focus 1" }).waitFor();
  } finally {
    await ctx.close();
  }
});
test("custom Pomodoro rounds show the whole schedule end time in focus mode", async () => {
  const { ctx, p } = await visit({ width: 320, height: 640 });
  try {
    await p.clock.setFixedTime(new Date("2026-12-11T23:15:00+07:00"));
    await openScheduleEditor(p);
    await p.getByRole("heading", { name: "Buat jadwal", exact: true }).waitFor();
    await p.keyboard.press("Escape");
    await p.evaluate(() => {
      const key = "timeflow:workspace";
      const data = JSON.parse(localStorage.getItem(key));
      Object.assign(data.draft, { immediate: false, date: "2026-12-12", time: "09:00" });
      localStorage.setItem(key, JSON.stringify(data));
    });
    await p.reload();
    await openScheduleEditor(p);
    assert.equal(await p.locator('input[type="date"], input[type="time"]').count(), 0);
    const startButton = p.getByRole("button", { name: "Mulai jadwal", exact: true });
    const startButtonBox = await startButton.boundingBox();
    assert.ok(startButtonBox.y + startButtonBox.height <= p.viewportSize().height);
    await p.getByText("Tambahkan putaran Pomodoro", { exact: true }).click();
    const pattern = p.getByRole("radio", { name: /25 menit fokus/ });
    const rounds = p.getByRole("spinbutton", { name: "Jumlah putaran", exact: true });
    const add = p.getByRole("button", { name: "Tambah Pomodoro", exact: true });

    await rounds.fill("101");
    assert.ok(await add.isDisabled());
    await pattern.press("ArrowRight");
    await rounds.fill("3");
    await add.click();
    assert.equal(
      await p.getByLabel("Nama jadwal", { exact: true }).inputValue(),
      "Pomodoro 50/10",
    );

    await pattern.press("Space");
    await rounds.fill("1");
    await add.click();
    const durations = p.getByLabel("Durasi (menit)", { exact: true });
    assert.deepEqual(
      await durations.evaluateAll((inputs) => inputs.map((i) => i.valueAsNumber)),
      [50, 10, 50, 10, 50, 10, 25, 5],
    );

    const start = new Date("2026-12-11T23:20:00+07:00");
    await p.clock.setFixedTime(start);
    await p.getByText("01 · 23:20 – 00:10", { exact: true }).waitFor();
    await startButton.click();
    await p.locator(".session h2", { hasText: "Focus 1" }).waitFor();
    const savedStart = await p.evaluate(() =>
      JSON.parse(localStorage.getItem("timeflow:workspace")).run.start,
    );
    assert.equal(savedStart, start.getTime());
    const endTime = p.getByText("Jadwal selesai pukul 02:50", { exact: true });
    assert.equal(await endTime.count(), 0);
    await p.keyboard.press("f");
    await endTime.waitFor();
    const endBox = await endTime.boundingBox();
    const exitBox = await p
      .getByRole("button", { name: "Keluar layar penuh" })
      .boundingBox();
    assert.ok(endBox.x + endBox.width < exitBox.x);
    await p.keyboard.press("f");
    await endTime.waitFor({ state: "detached" });
  } finally {
    await ctx.close();
  }
});
test("settings sync across tabs, JSON backup round trip, offline reload", async () => {
  const { ctx, p } = await visit();
  try {
    const worker = await p.request.get(new URL("/sw.js", p.url()).href);
    assert.equal(worker.status(), 200);
    assert.match(worker.headers()["content-type"], /javascript/);
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
    const p2 = await ctx.newPage();
    await p2.goto(base);
    await navItem(p, "Pengaturan");
    await navItem(p2, "Pengaturan");
    await p.getByLabel("Persentase sesi").uncheck();
    await p2.getByLabel("Persentase sesi").and(p2.locator(":not(:checked)")).waitFor();
    await p.getByRole("button", { name: "Data", exact: true }).click();
    const download = p.waitForEvent("download");
    await p.getByRole("button", { name: "Ekspor JSON" }).click();
    const f = await (await download).path();
    await p.locator("input[type=file]").setInputFiles(f);
    await p.getByRole("button", { name: "Lanjutkan" }).click();
    await p.keyboard.press("Escape");
    await ctx.setOffline(true);
    await p.reload();
    await openScheduleEditor(p);
    await p.getByLabel("Nama jadwal", { exact: true }).fill("Offline");
    await p.getByLabel("Nama aktivitas", { exact: true }).fill("Review");
    await p.getByRole("button", { name: "Mulai jadwal", exact: true }).click();
    await p.locator(".session h2", { hasText: "Review" }).waitFor();
  } finally {
    await ctx.close();
  }
});
test("schedule editing is inline and cancellation requires confirmation", async () => {
  for (const size of [
    { width: 1280, height: 800 },
    { width: 360, height: 740 },
  ]) {
    const { ctx, p } = await visit(size);
    try {
      async function centered() {
        const dlg = p.locator("dialog[open]").last();
        await dlg.waitFor();
        const r = await dlg.boundingBox();
        assert.ok(Math.abs(r.x + r.width / 2 - size.width / 2) < 2);
        assert.ok(Math.abs(r.y + r.height / 2 - size.height / 2) < 2);
        assert.ok(r.width < size.width && r.height < size.height);
      }
      await navItem(p, "Pengaturan");
      await centered();
      await p.keyboard.press("Escape");
      await openTemplate(p, "Balanced Study");
      await p.getByRole("heading", { name: "Editor jadwal" }).waitFor();
      assert.equal(await p.getByRole("dialog").count(), 0);
      await p
        .getByRole("button", { name: "Tambah aktivitas", exact: true })
        .click();
      assert.equal(
        await p.getByLabel("Nama aktivitas", { exact: true }).count(),
        5,
      );
      await p
        .getByLabel("Nama aktivitas", { exact: true })
        .last()
        .fill("Review");
      await p
        .getByRole("button", { name: "Mulai jadwal", exact: true })
        .click();
      const start = await p.evaluate(
        () => JSON.parse(localStorage.getItem("timeflow:workspace")).run.start,
      );
      await p.clock.setFixedTime(new Date(start + 750000));
      await p.getByRole("timer").filter({ hasText: /^12:30$/ }).waitFor();
      await p.waitForFunction(
        () => document.querySelector(".progress-value")?.textContent === "50%",
      );
      await p.getByRole("button", { name: "Kelola jadwal", exact: true }).click();
      await p
        .getByRole("button", { name: "Batalkan jadwal", exact: true })
        .click();
      await centered();
      await p
        .getByRole("button", { name: "Batal", exact: true })
        .last()
        .click();
      assert.ok(await p.getByRole("heading", { name: "Editor jadwal" }).isVisible());
      assert.ok(await p.evaluate(() => Boolean(JSON.parse(localStorage.getItem("timeflow:workspace")).run)));
      await p
        .getByRole("button", { name: "Batalkan jadwal", exact: true })
        .click();
      await p
        .getByRole("button", { name: "Ya, batalkan jadwal", exact: true })
        .click();
      await p.getByRole("button", { name: "Buat jadwal", exact: true }).waitFor();
      assert.equal(await p.locator(".focus-progress").count(), 0);
      const data = await p.evaluate(() =>
        JSON.parse(localStorage.getItem("timeflow:workspace")),
      );
      assert.equal(data.run, null);
      assert.equal(data.history[0].status, "cancelled");
    } finally {
      await ctx.close();
    }
  }
});
test("focus mode shows the clock, active session, countdown and schedule end time", async () => {
  const { ctx, p } = await visit();
  try {
    await p.clock.setFixedTime(new Date("2026-12-11T14:30:12+07:00"));
    await openTemplate(p, "Balanced Study");
    await p.getByRole("button", { name: "Mulai jadwal", exact: true }).click();
    await p.getByRole("heading", { name: "14:30:12", exact: true }).waitFor();
    await p.getByRole("timer").filter({ hasText: /^25:00$/ }).waitFor();
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
      [320, 640],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height });
      await p.getByRole("button", { name: "Mode fokus", exact: true }).click();
      await p.waitForSelector(".workspace.focused");
      await p.getByRole("heading", { name: "14:30:12", exact: true }).waitFor();
      await p.getByText("Jadwal selesai pukul 15:30", { exact: true }).waitFor();
      await p.getByRole("heading", { name: "Study Session 1", exact: true }).waitFor();
      await p.getByRole("timer").filter({ hasText: /^25:00$/ }).waitFor();
      assert.equal(await p.locator(".session h2").isVisible(), false);
      assert.equal(await p.locator(".focus-progress").isVisible(), false);
      assert.equal(await p.locator(".date").isVisible(), false);
      await p.evaluate(() => document.fonts.ready);
      const layout = await p.evaluate(() => {
        const box = (selector) =>
          document.querySelector(selector).getBoundingClientRect();
        const clock = box(".clock");
        const ends = box(".focus-schedule-end");
        const timer = box('[role="timer"]');
        return {
          centerX: (clock.left + clock.right) / 2 - innerWidth / 2,
          centerY: (clock.top + clock.bottom) / 2 - innerHeight / 2,
          endLeft: ends.left,
          endTop: ends.top,
          timerGap: timer.top - clock.bottom,
          timerHeight: timer.height,
          toolbarGap: clock.top - box(".focus-toolbar").bottom,
        };
      });
      assert.ok(
        Math.abs(layout.centerX) < 2 &&
          Math.abs(layout.centerY) < 2 &&
          layout.endLeft >= 0 && layout.endLeft < 32 &&
          layout.endTop >= 0 && layout.endTop < 44 &&
          layout.timerGap >= 0 && layout.timerHeight < 24 &&
          layout.toolbarGap >= 0,
        JSON.stringify({ width, height, ...layout }),
      );
      await p.keyboard.press("f");
      await p.waitForSelector(".workspace:not(.focused)");
      await p.getByRole("heading", { name: "14:30:12", exact: true }).waitFor();
      await p.getByRole("timer").filter({ hasText: /^25:00$/ }).waitFor();
    }
    await p.getByRole("button", { name: "Mode fokus", exact: true }).click();
    await p.waitForSelector(".workspace.focused");
    await p.clock.setFixedTime(new Date("2026-12-11T14:55:12+07:00"));
    await p.getByRole("heading", { name: "Break", exact: true }).waitFor();
    await p.getByRole("timer").filter({ hasText: /^05:00$/ }).waitFor();
  } finally {
    await ctx.close();
  }
});
test("prayer times use the selected city's time zone and remain available offline", async () => {
  const { ctx, p } = await visit({ width: 320, height: 640 });
  const city = "0353ab4cbed5beae847a7ff6e220b5cf";
  const api = "https://api.myquran.com/v3/sholat";
  const row = { subuh: "04:49", dzuhur: "12:24", ashar: "15:50", maghrib: "18:34", isya: "19:49" };
  const morning = { ...row, subuh: "04:50" };
  try {
    await p.clock.setFixedTime(new Date("2026-12-31T13:25:00+07:00"));
    await ctx.route(`${api}/kabkota/all`, (route) => route.fulfill({
      json: { status: true, data: [{ id: city, lokasi: "KOTA AMBON" }] },
    }));
    for (const [period, date, times] of [
      ["2026-12", "2026-12-31", row],
      ["2027-01", "2027-01-01", morning],
    ]) {
      await ctx.route(`${api}/jadwal/${city}/${period}`, (route) => route.fulfill({
        json: { status: true, data: { prov: "MALUKU", jadwal: { [date]: times } } },
      }));
    }

    await navItem(p, "Pengaturan");
    await p.getByRole("button", { name: "Jadwal salat" }).click();
    await p.getByRole("searchbox", { name: "Cari kota atau kabupaten" }).fill("Ambon");
    await p.getByRole("combobox", { name: "Kota atau kabupaten" }).selectOption(city);
    await p.getByRole("heading", { name: "Kamis, 31 Desember 2026 · WIT" }).waitFor();
    assert.equal(await p.locator(".prayer-day dt").count(), 5);
    await p.getByText("Asar 15:50 WIT · 25 menit 0 detik lagi", { exact: true }).waitFor();
    await p.getByRole("button", { name: "Tutup", exact: true }).click();
    const clockPrayer = p.locator(".clock-center > .prayer-upcoming");
    const prayerTimer = clockPrayer.getByRole("timer", { name: "Hitung mundur salat" });
    await prayerTimer.filter({ hasText: /^00:25:00$/ }).waitFor();
    await clockPrayer.getByText("Asar 15:50 WIT", { exact: true }).waitFor();
    for (const width of [1366, 320]) {
      await p.setViewportSize({ width, height: 640 });
      const bounds = await clockPrayer.boundingBox();
      assert.ok(Math.abs(bounds.x + bounds.width / 2 - width / 2) < 1);
      assert.ok(Math.abs(640 - bounds.y - bounds.height - 16) < 1);
    }
    await p.clock.setFixedTime(new Date("2026-12-31T13:25:01+07:00"));
    await prayerTimer.filter({ hasText: /^00:24:59$/ }).waitFor();
    await p.clock.setFixedTime(new Date("2026-12-31T13:50:00+07:00"));
    await prayerTimer.filter({ hasText: /^02:44:00$/ }).waitFor();
    await clockPrayer.getByText("Magrib 18:34 WIT", { exact: true }).waitFor();
    await p.clock.setFixedTime(new Date("2026-12-31T21:00:00+07:00"));
    await p.getByRole("button", { name: "Mode fokus", exact: true }).click();
    await prayerTimer.filter({ hasText: /^05:50:00$/ }).waitFor();
    await clockPrayer.getByText("Subuh 04:50 WIT", { exact: true }).waitFor();
    assert.ok(await prayerTimer.evaluate((timer) =>
      timer.getBoundingClientRect().bottom <= timer.nextElementSibling.getBoundingClientRect().top,
    ));
    const bottomGap = await clockPrayer.evaluate((label) => innerHeight - label.getBoundingClientRect().bottom);
    assert.ok(bottomGap >= 16 && bottomGap <= 24, `Prayer countdown bottom gap: ${bottomGap}px`);
    await p.clock.setFixedTime(new Date("2026-12-31T22:05:01+07:00"));
    await prayerTimer.filter({ hasText: /^04:44:59$/ }).waitFor();
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));

    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    await ctx.unrouteAll();
    await ctx.setOffline(true);
    await p.reload();
    await navItem(p, "Pengaturan");
    await p.getByRole("button", { name: "Jadwal salat" }).click();
    await p.getByRole("heading", { name: /^Jumat, 0?1 Januari 2027 · WIT$/ }).waitFor();
    await p.getByText("Subuh 04:50 WIT · 4 jam 44 menit 59 detik lagi", { exact: true }).waitFor();
    assert.equal(await p.getByRole("combobox", { name: "Kota atau kabupaten" }).inputValue(), city);
  } finally {
    await ctx.close();
  }
});
test("alarm and quick timer ring independently", async () => {
  const { ctx, p } = await visit({ width: 320, height: 640 });
  try {
    await p.clock.install({ time: new Date("2026-12-16T06:59:00+07:00") });
    await navItem(p, "Alarm");
    await p.getByLabel("Waktu alarm").fill("07:00");
    await navItem(p, "Pasang alarm");
    await navItem(p, "Buat jadwal");
    await navItem(p, "Mulai timer");
    await p.getByRole("timer").waitFor();
    await p.evaluate(() => {
      window.notes = [];
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        window.notes.push(this.frequency.value);
        return start.apply(this, args);
      };
    });
    for (const minutes of [1, 26]) {
      await p.clock.setSystemTime(new Date(Date.parse("2026-12-16T06:59:00+07:00") + minutes * 60000));
      await p.clock.runFor(1100);
      await p.waitForFunction(() => window.notes.length >= 6, null, { timeout: 4000 });
      assert.deepEqual(await p.evaluate(() => window.notes.splice(0)), [392, 588, 392, 588, 392, 588]);
    }
  } finally {
    await ctx.close();
  }
});

test("downloaded extension plays timer and alarm after tab closes", async () => {
  const { mkdtemp, readFile, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { unzipSync } = await import("fflate");
  const dir = await mkdtemp(join(tmpdir(), "timeflow-"));
  const { ctx, p } = await visit();
  let profile;
  try {
    await navItem(p, "Alarm");
    await p.locator("summary").last().click();
    const download = p.waitForEvent("download");
    await navItem(p, "Unduh ekstensi");
    const files = unzipSync(await readFile(await (await download).path()));
    for (const name of ["manifest.json", "bridge.js", "worker.js", "sound.js", "sound.html"]) {
      await writeFile(join(dir, name), files[name]);
    }
    await ctx.close();
    profile = await chromium.launchPersistentContext("", {
      channel: "chromium",
      executablePath: process.env.TEST_CHROME,
      args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
    });
    const page = await profile.newPage();
    page.setDefaultTimeout(6000);
    await page.goto(base);
    await page.waitForSelector("html[data-timeflow-connected]");
    const worker = profile.serviceWorkers()[0];
    await worker.evaluate(() => {
      const send = chrome.runtime.sendMessage.bind(chrome.runtime);
      chrome.runtime.sendMessage = async (...args) => {
        const reply = await send(...args);
        globalThis.lastSound = reply;
        return reply;
      };
    });
    await navItem(page, "Buat jadwal");
    await navItem(page, "Mulai timer");
    await navItem(page, "Jeda");
    await page.waitForTimeout(200);
    assert.equal(await worker.evaluate(async () => !!await chrome.alarms.get("timer")), false);
    await navItem(page, "Lanjutkan");
    await navItem(page, "Alarm");
    await navItem(page, "Pasang alarm");
    await navItem(page, "Alarm");
    await navItem(page, "Batalkan alarm");
    await page.waitForTimeout(200);
    assert.deepEqual(await worker.evaluate(async () => (await chrome.alarms.getAll()).map(a => a.name)), ["timer"]);
    // Compress both deadlines to keep this real-clock integration test short.
    const start = Date.now();
    await page.evaluate((start) => {
      const root = document.documentElement;
      root.dataset.timeflowSchedule = JSON.stringify({
        ...JSON.parse(root.dataset.timeflowSchedule), timer: start + 2000, alarm: start + 5000,
      });
      window.dispatchEvent(new Event("timeflow:sync"));
    }, start);
    await page.waitForTimeout(250);
    await page.close();
    for (const offset of [2000, 5000]) {
      await new Promise(resolve => setTimeout(resolve, start + offset + 1200 - Date.now()));
      const result = await worker.evaluate(() => globalThis.lastSound);
      assert.equal(result.state, "running");
      assert.ok(result.played >= start + offset - 10);
    }
  } finally {
    await profile?.close();
    await ctx.close();
    await rm(dir, { recursive: true, force: true });
  }
});
