/**
 * Measures the metronome's own timing in the live page and writes the
 * result to content/accuracy.json, the file the home page's social proof
 * reads. Run it after a change to the scheduler:
 *
 *   node checks/measure-accuracy.mjs
 *
 * The measurement taps the audio graph in the page: the click's audible
 * onset is read at the audio thread (ScriptProcessor) and compared with the
 * nominal beat. Onsets that belong to the same beat (an accent plays two
 * tones) are clustered first. If the tap cannot run, the script falls back
 * to the times the scheduler asked the audio clock for and says so in the
 * report.
 */
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const DIST = path.resolve("dist");
const PORT = 4183;
const BPM = 120;
const RUN_MS = 14000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

function serve() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let file = path.join(DIST, decodeURIComponent(url.pathname));
    if (url.pathname.endsWith("/")) file = path.join(file, "index.html");
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(DIST, "index.html");
    }
    res.writeHead(200, {
      "content-type": MIME[path.extname(file)] || "application/octet-stream",
    });
    res.end(fs.readFileSync(file));
  });
  return new Promise((resolve) => server.listen(PORT, () => resolve(server)));
}

const TAP = () => {
  const w = window;
  w.__probe = { onsets: [], scheduled: [], drift: [] };
  const NativeCtx = w.AudioContext || w.webkitAudioContext;
  if (!NativeCtx) return;
  class Patched extends NativeCtx {
    constructor(...args) {
      super(...args);
      w.__ctx = this;
    }
  }
  w.AudioContext = Patched;
  const origConnect = w.AudioNode.prototype.connect;
  w.AudioNode.prototype.connect = function (dest, ...rest) {
    try {
      const ctx = this.context;
      if (ctx && dest === ctx.destination) {
        if (!w.__tap && typeof ctx.createScriptProcessor === "function") {
          const sp = ctx.createScriptProcessor(2048, 1, 1);
          w.__tap = sp;
          sp.onaudioprocess = (event) => {
            const ch = event.inputBuffer.getChannelData(0);
            let peak = 0;
            let peakIndex = -1;
            for (let i = 0; i < ch.length; i += 1) {
              const v = Math.abs(ch[i]);
              if (v > 0.05) {
                w.__probe.onsets.push(event.playbackTime + i / ctx.sampleRate);
              }
              if (v > peak) {
                peak = v;
                peakIndex = i;
              }
            }
            // the peak of the buffer is the click itself: use it when the
            // buffer holds one
            if (peak > 0.12 && peakIndex >= 0) {
              w.__probe.peaks.push({
                time: event.playbackTime + peakIndex / ctx.sampleRate,
                peak,
              });
            }
          };
          origConnect.call(this, sp);
          origConnect.call(sp, ctx.destination);
        } else if (w.__tap) {
          origConnect.call(this, w.__tap);
        }
      }
    } catch {
      /* the tap is best effort */
    }
    return origConnect.call(this, dest, ...rest);
  };
  try {
    const origStart = w.OscillatorNode.prototype.start;
    w.OscillatorNode.prototype.start = function (when, offset) {
      try {
        w.__probe.scheduled.push({
          when: typeof when === "number" ? when : this.context.currentTime,
          ctx: this.context.currentTime,
          perf: performance.now(),
        });
      } catch {
        /* ignore */
      }
      return origStart.call(this, when, offset);
    };
  } catch {
    /* ignore */
  }
};

function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return { mean, median, min: sorted[0], max: sorted[sorted.length - 1] };
}

/** Keeps one time per beat: onsets of the same beat sit within 60 ms. */
function cluster(times, toleranceMs) {
  const sorted = [...times].sort((a, b) => a - b);
  const out = [];
  for (const t of sorted) {
    const last = out[out.length - 1];
    if (last === undefined || (t - last) * 1000 > toleranceMs) {
      out.push(t);
    }
  }
  return out;
}

const server = await serve();
const browser = await chromium.launch({
  args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"],
});
let report = null;
try {
  const page = await browser.newPage();
  await page.addInitScript(TAP);
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: "load" });
  await page.waitForSelector("#bpm-number", { timeout: 20000 });
  await page.fill("#bpm-number", String(BPM));
  await page.click('[data-jtbd-action="start"]');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    window.__probe.peaks = [];
    const id = window.setInterval(() => {
      const ctx = window.__ctx;
      if (ctx) {
        window.__probe.drift.push({ ctx: ctx.currentTime, perf: performance.now() });
      }
    }, 100);
    window.__driftTimer = id;
  });
  await page.waitForTimeout(RUN_MS);
  const probe = await page.evaluate(() => {
    window.clearInterval(window.__driftTimer);
    return window.__probe;
  });

  const nominal = 60000 / BPM;
  let source = "audible-onset";
  let beats = [];
  const peakTimes = (probe.peaks || []).map((p) => p.time);
  if (peakTimes.length >= 8) {
    beats = cluster(peakTimes, 60);
  }
  if (beats.length < 8) {
    source = "audio-clock-schedule";
    beats = [];
    const scheduled = probe.scheduled;
    const walls = scheduled.map((s) => s.perf + (s.when - s.ctx));
    for (const wall of walls) {
      const last = beats[beats.length - 1];
      if (last === undefined || wall - last > 0.06) beats.push(wall);
    }
  }
  if (beats.length < 6) {
    throw new Error("no click timing captured");
  }
  const gaps = [];
  for (let i = 1; i < beats.length; i += 1) {
    const gap = (beats[i] - beats[i - 1]) * 1000;
    if (gap > nominal * 0.5) gaps.push(gap);
  }
  const gapStats = stats(gaps);
  const deviations = gaps.map((g) => Math.abs(g - nominal));
  const worst = Math.max(...deviations);
  const driftSamples = probe.drift;
  let driftMs = 0;
  let driftWindowMs = 0;
  if (driftSamples.length > 4) {
    const first = driftSamples[0];
    const last = driftSamples[driftSamples.length - 1];
    driftWindowMs = last.perf - first.perf;
    driftMs = (last.ctx - first.ctx) * 1000 - driftWindowMs;
  }
  const checkedOn = new Date().toISOString().slice(0, 10);
  report = {
    checkedOn,
    bpm: BPM,
    beats: gaps.length,
    nominalMs: Number(nominal.toFixed(3)),
    meanMs: Number(gapStats.mean.toFixed(3)),
    medianMs: Number(gapStats.median.toFixed(3)),
    maxDeviationMs: Number(worst.toFixed(3)),
    driftMs: Number(driftMs.toFixed(3)),
    driftWindowMs: Math.round(driftWindowMs),
    source,
    environment:
      "Chromium on Linux, Web Audio, device output latency not compensated",
    method:
      source === "audible-onset"
        ? "the click's audible onset was read at the audio thread in the live page and compared with the nominal beat"
        : "the times the scheduler asked the audio clock for were read in the live page and compared with the nominal beat",
  };
} finally {
  await browser.close();
  server.close();
}

fs.mkdirSync(path.resolve("content"), { recursive: true });
fs.writeFileSync(
  path.resolve("content/accuracy.json"),
  `${JSON.stringify(report, null, 2)}\n`,
  "utf8",
);
console.log("accuracy measurement written to content/accuracy.json");
console.log(JSON.stringify(report, null, 2));
