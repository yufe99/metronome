// Layout measurements for the site's own pages: the phone first screen and
// the shared content edge. Run with:
//   node checks/measure-layout.mjs [baseUrl]
// Prints one MEASURE line per question and exits 0 only when all are in bounds.
//
// The controls measured here are the ones the metronome card really renders:
// #bpm-number (the tempo field), #bpm-slider (the tempo slider), the -/+ nudge
// buttons, [data-jtbd-action="start"] (the primary button) and the tap pad.
// Nothing is measured by a selector the page does not carry, so a missing
// control reads as a failed measurement instead of a silent null.

import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".txt": "text/plain",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".json": "application/json",
  ".woff2": "font/woff2",
};

const results = [];
function measure(name, ok, value, unit, detail) {
  results.push({ name, ok, value, unit, detail });
  console.log(`MEASURE ${JSON.stringify({ name, ok, value, unit, detail })}`);
}

const base = process.argv[2] || null;
let server = null;
let baseUrl = base;
if (!baseUrl) {
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(req.url.split("?")[0]);
    let file = path.join(root, p);
    if (fs.existsSync(file) && fs.statSync(file).isDirectory())
      file = path.join(file, "index.html");
    else if (!fs.existsSync(file))
      file = path.join(file, p.replace(/\/+$/, "") + ".html");
    if (!fs.existsSync(file)) {
      res.writeHead(404, { "content-type": "text/html" });
      res.end("<h1>Not found</h1>");
      return;
    }
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(4321, "127.0.0.1", () => r()));
  baseUrl = "http://localhost:4321";
}

const browser = await chromium.launch();

/* The controls the owner asked to sit on one phone screen, with the first
   match of each list being the one the page really renders. */
const PHONE_CONTROLS = [
  { key: "tempo field", selectors: ["#bpm-number", "[data-tool-input=\"bpm\"]", "input.numfield"] },
  { key: "tempo slider", selectors: ["#bpm-slider", "input[type=\"range\"]"] },
  { key: "nudge buttons", selectors: ["[data-bpm-step=\"-1\"]", "[data-bpm-step]", ".stepper__btn"] },
  { key: "start button", selectors: ["[data-jtbd-action=\"start\"]", "button[data-jtbd-action=\"start\"]"] },
  { key: "tap pad", selectors: ["[data-tap-pad]", "[data-jtbd-action=\"tap\"]"] },
  { key: "beat hint", selectors: ["[data-beat-hint]", ".instrument__beat-hint", "[data-capability=\"metronome-meter\"] .instrument__hint"] },
];

const PHONE_HEIGHT = 844;

for (const route of ["/", "/tap-tempo/"]) {
  const page = await browser.newPage({ viewport: { width: 390, height: PHONE_HEIGHT }, isMobile: true, hasTouch: true });
  await page.goto(baseUrl + route, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("#bpm-number", { state: "attached", timeout: 15000 });
  const info = await page.evaluate((controls) => {
    const found = {};
    for (const control of controls) {
      let hit = null;
      for (const selector of control.selectors) {
        const el = document.querySelector(selector);
        if (el) {
          const r = el.getBoundingClientRect();
          hit = { selector, top: Math.round(r.top + window.scrollY), bottom: Math.round(r.bottom + window.scrollY) };
          break;
        }
      }
      found[control.key] = hit;
    }
    const tempo = document.querySelector("#bpm-number, [data-tool-input=\"bpm\"]");
    const r = tempo ? tempo.getBoundingClientRect() : null;
    return {
      controls: found,
      firstActionY: r ? Math.round(r.top + window.scrollY) : null,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
  }, PHONE_CONTROLS);

  const missing = PHONE_CONTROLS.filter((c) => !info.controls[c.key]).map((c) => c.key);
  measure(
    `phone controls present ${route}`,
    missing.length === 0,
    PHONE_CONTROLS.length - missing.length,
    "controls",
    missing.length === 0 ? "all phone controls found" : `missing: ${missing.join(", ")}`,
  );

  measure(
    `phone first action ${route}`,
    info.firstActionY !== null && info.firstActionY < PHONE_HEIGHT / 2,
    info.firstActionY,
    "px",
    "top of the real tempo field, bounds 0..422 (upper half of an 844px screen)",
  );

  const offscreen = PHONE_CONTROLS.filter((c) => {
    const hit = info.controls[c.key];
    return hit && hit.bottom > PHONE_HEIGHT;
  }).map((c) => `${c.key}@${info.controls[c.key].bottom}`);
  measure(
    `phone first screen ${route}`,
    offscreen.length === 0,
    offscreen.length === 0 ? PHONE_HEIGHT : offscreen.join(", "),
    "px",
    "every control below the 844px fold",
  );

  measure(
    `phone overflow ${route}`,
    info.scrollWidth <= info.innerWidth + 1,
    info.scrollWidth - info.innerWidth,
    "px",
    "document scrollWidth - viewport width",
  );
  await page.close();
}

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(baseUrl + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForSelector("#bpm-number", { state: "attached", timeout: 15000 });
const edges = await page.evaluate(() => {
  const left = (s) => {
    const e = document.querySelector(s);
    if (!e) return null;
    return Math.round(e.getBoundingClientRect().left);
  };
  return {
    headerInner: left(".site-header__inner"),
    bandGrid: left(".band__grid"),
    toolSection: left(".tool-section__inner"),
    instrument: left("[data-instrument]") ?? left(".instrument"),
    lowerContainer: left(".section .container"),
  };
});
const values = Object.values(edges).filter((v) => typeof v === "number");
const spread = values.length ? Math.max(...values) - Math.min(...values) : null;
measure("desktop content edge spread", spread !== null && spread <= 8, spread, "px", JSON.stringify(edges));

const desktopTempo = await page.evaluate(() => {
  const input = document.querySelector("#bpm-number");
  const slider = document.querySelector("#bpm-slider");
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: Math.round(r.left), width: Math.round(r.width), top: Math.round(r.top) };
  };
  return { input: box(input), slider: box(slider) };
});
measure(
  "desktop tempo controls measured",
  Boolean(desktopTempo.input && desktopTempo.slider),
  desktopTempo.input && desktopTempo.slider ? "found" : "missing",
  "",
  JSON.stringify(desktopTempo),
);

await browser.close();
if (server) {
  if (typeof server.closeAllConnections === "function") server.closeAllConnections();
  server.close();
}

const failed = results.filter((r) => !r.ok);
process.exit(failed.length === 0 ? 0 : 1);
