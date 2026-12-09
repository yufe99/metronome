import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve("dist");
const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".jpg":"image/jpeg", ".png":"image/png", ".txt":"text/plain", ".xml":"application/xml", ".ico":"image/x-icon" };
const server = http.createServer((req,res)=>{
  let p = decodeURIComponent(req.url.split("?")[0]);
  let f = path.join(root, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, "index.html");
  res.writeHead(200, {"content-type": types[path.extname(f)] || "application/octet-stream"});
  fs.createReadStream(f).pipe(res);
});
await new Promise(r=>server.listen(4199,r));
const browser = await chromium.launch();
for (const [route,width] of [["/",390],["/",1440]]) {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  await page.goto("http://localhost:4199"+route, { waitUntil: "networkidle" });
  const out = await page.evaluate(() => {
    const lines = [];
    const walk = (el, d) => {
      const r = el.getBoundingClientRect();
      lines.push("  ".repeat(d) + el.tagName + "." + (el.className||"").toString().split(" ").slice(0,2).join(".") + " | " + Math.round(r.top) + ".." + Math.round(r.bottom) + " h=" + Math.round(r.height));
      [...el.children].forEach(c => walk(c, d+1));
    };
    const z = document.querySelector(".zone--tempo");
    if (z) walk(z, 0);
    const b = document.querySelector(".band");
    if (b) { const r = b.getBoundingClientRect(); lines.push("BAND " + Math.round(r.top) + ".." + Math.round(r.bottom)); }
    return lines.join("\n");
  });
  console.log("=== " + route + " @" + width + "\n" + out);
  await page.close();
}
await browser.close();
server.close();
