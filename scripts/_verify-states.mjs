import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve("dist");
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  let file = path.join(root, decodeURIComponent(url.pathname));
  try {
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file)) file = path.join(root, "index.html");
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    res.end(fs.readFileSync(file));
  } catch {
    res.writeHead(500);
    res.end("err");
  }
});
await new Promise((r) => server.listen(4183, r));

const browser = await chromium.launch();
const readStates = (page) =>
  page.$$eval("[data-capability]", (els) =>
    els.map((e) => [e.getAttribute("data-capability"), e.getAttribute("data-state")]),
  );

const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://localhost:4183/", { waitUntil: "networkidle" });
console.log("initial", JSON.stringify(await readStates(page)));
const options = await page.$$eval("#meter-select option", (o) => o.map((x) => x.value));
console.log("meter options", JSON.stringify(options));
if (options.includes("7/8")) await page.selectOption("#meter-select", "7/8");
await page.waitForTimeout(500);
console.log("after meter", JSON.stringify(await readStates(page)));
const latency = await page.$('[data-capability="metronome-latency"] button');
if (latency) await latency.click();
await page.waitForTimeout(500);
console.log("after latency", JSON.stringify(await readStates(page)));
const metrics = await page.evaluate(() => {
  const q = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top + window.scrollY), h: Math.round(r.height) };
  };
  return {
    bpm: q("#bpm-number"),
    primary: q("[data-primary]"),
    tap: q("[data-tap-pad]"),
    meter: q("#meter-select"),
    beats: q("#meter-beats"),
    lamps: q(".lamps"),
  };
});
console.log("phone", JSON.stringify(metrics));

const tapPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
await tapPage.goto("http://localhost:4183/tap-tempo/", { waitUntil: "networkidle" });
const pad = await tapPage.$("[data-tap-pad]");
if (pad) {
  for (let i = 0; i < 4; i += 1) {
    await pad.click();
    await tapPage.waitForTimeout(500);
  }
}
const hrefs = await tapPage.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href")));
console.log("tap hrefs", JSON.stringify(hrefs.filter((h) => h && (h === "/" || h.includes("bpm")))));
await browser.close();
server.close();
