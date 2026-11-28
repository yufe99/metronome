import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve("dist");
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split("?")[0]);
  let file = path.join(root, p);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  else if (!fs.existsSync(file)) file = path.join(root, p.replace(/\/+$/, "") + ".html");
  if (!fs.existsSync(file)) { res.writeHead(404); res.end("nf"); return; }
  const ext = path.extname(file);
  const type = ext === ".html" ? "text/html" : ext === ".js" ? "text/javascript" : ext === ".css" ? "text/css" : "application/octet-stream";
  res.writeHead(200, { "content-type": type });
  res.end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(4177, r));
const b = await chromium.launch();
for (const route of ["/", "/tap-tempo/"]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto("http://localhost:4177" + route, { waitUntil: "networkidle" });
  const stack = await page.evaluate(() => Array.from(document.querySelectorAll("body *"))
    .filter((el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top < 900 && r.bottom > 0 && r.width > 0; })
    .map((el) => { const r = el.getBoundingClientRect(); return `${el.tagName}.${String(el.className).slice(0,30)} ${Math.round(r.top)}..${Math.round(r.bottom)}`; }).slice(0, 45));
  console.log("== " + route + "\n" + stack.join("\n"));
  await ctx.close();
}
await b.close();
server.close();
