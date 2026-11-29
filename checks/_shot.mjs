import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve("dist");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".txt": "text/plain", ".xml": "application/xml", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg" };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split("?")[0]);
  let file = path.join(root, p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, p, "index.html");
  if (!fs.existsSync(file)) file = path.join(root, "404.html");
  res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  res.end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(4199, r));
const browser = await chromium.launch();
const shots = [
  ["home", "/", 1440, 900, "desktop-home"],
  ["home-phone", "/", 390, 844, "phone-home"],
  ["tap", "/tap-tempo/", 1440, 900, "desktop-tap"],
  ["pricing", "/pricing/", 1440, 900, "desktop-pricing"],
];
for (const [name, route, width, height, file] of shots) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto("http://localhost:4199" + route, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `shots/${file}.jpg`, type: "jpeg", quality: 72 });
  await page.close();
  console.log(file);
}
await browser.close();
server.close();
