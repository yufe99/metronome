import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve("dist");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".txt": "text/plain" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  let f = path.join(root, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, p, "index.html");
  if (!fs.existsSync(f)) { res.writeHead(404); res.end("nf"); return; }
  res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4199, r));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://localhost:4199/", { waitUntil: "networkidle" });
const out = await page.evaluate(() => {
  const grid = document.querySelector(".instrument__grid");
  const gs = grid ? getComputedStyle(grid) : null;
  const zones = Array.from(document.querySelectorAll(".zone")).map((z) => {
    const r = z.getBoundingClientRect();
    return { cls: z.className, x: Math.round(r.x), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom) };
  });
  const inst = document.querySelector(".instrument").getBoundingClientRect();
  const band = document.querySelector(".band").getBoundingClientRect();
  const more = document.querySelector(".more");
  const cs = more ? getComputedStyle(more) : null;
  return {
    gridCols: gs ? gs.gridTemplateColumns : null,
    gridDisplay: gs ? gs.display : null,
    zones,
    instrument: { top: Math.round(inst.top), bottom: Math.round(inst.bottom) },
    band: { top: Math.round(band.top), bottom: Math.round(band.bottom) },
    moreOpen: more ? more.open : null,
    moreDisplay: cs ? cs.display : null,
    moreBodyDisplay: (() => { const b = document.querySelector(".more__body"); return b ? getComputedStyle(b).display : null; })(),
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.close();
