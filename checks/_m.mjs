// scratch: dump the instrument subtree at 390x844
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve("dist");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".txt": "text/plain", ".xml": "application/xml" };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || "/").split("?")[0]);
  let file = path.join(root, p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, "index.html");
  if (p.endsWith("/") && fs.existsSync(path.join(root, p, "index.html"))) file = path.join(root, p, "index.html");
  const body = fs.readFileSync(file);
  res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  res.end(body);
});
await new Promise((r) => server.listen(4176, r));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://localhost:4176/", { waitUntil: "networkidle" });
const info = await page.evaluate(() => {
  const lines = [];
  const walk = (el, depth) => {
    const r = el.getBoundingClientRect();
    if (r.height < 1 && r.width < 1) return;
    const cls = (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || el.tagName;
    lines.push(`${"  ".repeat(depth)}${el.tagName}.${String(cls).split(" ")[0]} | ${Math.round(r.top)}..${Math.round(r.bottom)} h=${Math.round(r.height)}`);
    for (const c of el.children) walk(c, depth + 1);
  };
  walk(document.querySelector(".band"), 0);
  walk(document.querySelector(".instrument"), 0);
  return lines;
});
console.log(info.join("\n"));
await browser.close();
server.close();
