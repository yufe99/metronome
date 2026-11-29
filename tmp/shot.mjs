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
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
  ".webp": "image/webp",
  ".xml": "application/xml",
  ".woff2": "font/woff2",
};

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  let file = path.join(root, p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(root, p, "index.html");
  }
  if (!fs.existsSync(file)) {
    res.writeHead(404);
    res.end("not found");
    return;
  }
  res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(4177, r));

const browser = await chromium.launch();
for (const [name, width, height] of [
  ["home-1440", 1440, 900],
  ["home-390", 390, 844],
]) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto("http://localhost:4177/", { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `shots/${name}.jpg`, type: "jpeg", quality: 70 });
  const boxes = await page.evaluate(() => {
    const out = [];
    const push = (sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        const r = el.getBoundingClientRect();
        out.push({ sel, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), text: (el.textContent || "").trim().slice(0, 40) });
      });
    };
    push(".instrument");
    push("[data-capability]");
    push("[data-primary]");
    push("[data-tap-pad]");
    push(".plate");
    push(".band");
    return out;
  });
  console.log(name, JSON.stringify(boxes, null, 1));
  await page.close();
}
await browser.close();
server.close();
