import { chromium } from "playwright";
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("dist");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain", ".xml": "application/xml" };
const server = http.createServer(async (req, res) => {
  let p = decodeURIComponent((req.url || "/").split("?")[0]);
  let file = path.join(root, p);
  try {
    const buf = await readFile(file);
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    res.end(buf);
  } catch {
    try {
      const buf = await readFile(path.join(root, p, "index.html"));
      res.writeHead(200, { "content-type": "text/html" });
      res.end(buf);
    } catch {
      res.writeHead(404); res.end("no");
    }
  }
});
await new Promise((r) => server.listen(4178, r));

const browser = await chromium.launch();
for (const route of ["/", "/tap-tempo/"]) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
  page.on("pageerror", (e) => errs.push("pageerror: " + (e && e.message ? e.message : String(e)) + "\n" + (e && e.stack ? e.stack.split("\n").slice(0, 6).join("\n") : "")));
  await page.goto("http://localhost:4178" + route, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  // press start
  const btn = page.locator('[data-tool-primary]').first();
  if (await btn.count()) { await btn.click(); await page.waitForTimeout(800); }
  // tap
  const tap = page.locator('[data-tool-tap]').first();
  if (await tap.count()) { for (let i = 0; i < 4; i++) { await tap.click(); await page.waitForTimeout(400); } }
  console.log("==== ROUTE", route);
  console.log(errs.join("\n---\n") || "(no errors)");
  await page.close();
}
await browser.close();
server.close();
