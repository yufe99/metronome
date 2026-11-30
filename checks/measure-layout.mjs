// Layout measurements for the site's own pages: the phone first action and
// the shared content edge. Run with:
//   node checks/measure-layout.mjs [baseUrl]
// Prints one MEASURE line per question and exits 0 only when all are in bounds.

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
      file = path.join(root, p.replace(/\/+$/, "") + ".html");
    if (!fs.existsSync(file)) {
      res.writeHead(404, { "content-type": "text/html" });
      res.end("<h1>Not found</h1>");
      return;
    }
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(4321, r));
  baseUrl = "http://localhost:4321";
}

const browser = await chromium.launch();

for (const route of ["/", "/tap-tempo/"]) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto(baseUrl + route, { waitUntil: "networkidle" });
  const info = await page.evaluate(() => {
    const el = document.querySelector("#bpm-number");
    const r = el ? el.getBoundingClientRect() : null;
    return {
      firstActionY: r ? Math.round(r.top + window.scrollY) : null,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
  });
  measure(
    `phone first action ${route}`,
    info.firstActionY !== null && info.firstActionY < 422,
    info.firstActionY,
    "px",
    "bounds 0..422 (upper half of an 844px screen)",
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
await page.goto(baseUrl + "/", { waitUntil: "networkidle" });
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
    instrument: left(".instrument"),
    lowerContainer: left(".section .container"),
  };
});
const values = Object.values(edges).filter((v) => typeof v === "number");
const spread = Math.max(...values) - Math.min(...values);
measure("desktop content edge spread", spread <= 8, spread, "px", JSON.stringify(edges));

await browser.close();
if (server) server.close();

const failed = results.filter((r) => !r.ok);
process.exit(failed.length === 0 ? 0 : 1);
