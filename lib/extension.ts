export async function downloadExtension() {
  const { zipSync, strToU8 } = await import("fflate");
  const manifest = {
    manifest_version: 3,
    minimum_chrome_version: "116",
    name: "TimeFlow Alarm",
    version: "1.0.0",
    permissions: ["alarms", "storage", "offscreen"],
    background: { service_worker: "worker.js" },
    content_scripts: [{
      matches: [location.protocol + "//" + location.hostname + "/*"],
      js: ["bridge.js"],
    }],
  };
  const files: Record<string, Uint8Array> = {
    "manifest.json": strToU8(JSON.stringify(manifest, null, 2)),
  };
  for (const name of ["worker.js", "bridge.js", "sound.html", "sound.js"]) {
    const response = await fetch("/extension/" + name);
    if (!response.ok) throw Error(name);
    const prefix = name === "worker.js" || name === "bridge.js"
      ? "const TIMEFLOW_ORIGIN = " + JSON.stringify(location.origin) + ";\n" : "";
    files[name] = strToU8(prefix + await response.text());
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([new Uint8Array(zipSync(files))], { type: "application/zip" }));
  link.download = "TimeFlow-Alarm.zip";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
