import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve("dist");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".txt": "text/plain", ".webp": "image/webp", ".xml": "application/xml", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  let file = path.join(root, p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, p, "index.html");
  if (!fs.existsSync(file)) { res.writeHead(404); res.end("nf"); return; }
  res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(4177, r));
const browser = await chromium.launch();
const width = Number(process.argv[2] ?? 1440);
const page = await browser.newPage({ viewport: { width, height: 900 } });
await page.goto("http://localhost:4177/", { waitUntil: "networkidle" });
await page.waitForTimeout(300);
const rows = await page.evaluate(() => {
  const out = [];
  const walk = (el, depth) => {
    const r = el.getBoundingClientRect();
    if (r.height === 0 && r.width === 0) return;
    out.push(`${" ".repeat(depth)}${el.tagName.toLowerCase()}.${el.className?.toString().slice(0, 26)} h=${Math.round(r.height)} top=${Math.round(r.top)} bot=${Math.round(r.bottom)}`);
    for (const child of el.children) walk(child, depth + 1);
  };
  const inst = document.querySelector(".instrument");
  if (inst) walk(inst, 0);
  return out.join("\n");
});
console.log(rows);
await browser.close();
server.close();
