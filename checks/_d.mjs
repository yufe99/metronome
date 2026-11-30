import { chromium } from "playwright";
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const root = path.resolve("dist");
const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".txt":"text/plain", ".xml":"application/xml" };
const server = http.createServer((req,res)=>{ let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
  let f = path.join(root,p); if (!fs.existsSync(f)||fs.statSync(f).isDirectory()) f = path.join(root,"index.html");
  res.writeHead(200,{ "content-type": types[path.extname(f)]||"application/octet-stream" }); res.end(fs.readFileSync(f)); });
await new Promise(r=>server.listen(4199,r));
const browser = await chromium.launch();
for (const width of [390]) {
  const page = await browser.newPage({ viewport:{width,height:844} });
  await page.goto("http://localhost:4199/", { waitUntil:"networkidle" });
  const info = await page.evaluate(() => {
    const out = [];
    const walk = (el, depth) => {
      const r = el.getBoundingClientRect();
      out.push(`${"  ".repeat(depth)}${el.tagName}.${(el.className||"").toString().split(" ").join(".")} | ${Math.round(r.top)}..${Math.round(r.bottom)} h=${Math.round(r.height)}`);
      if (depth >= 2) return;
      for (const c of el.children) walk(c, depth+1);
    };
    const band = document.querySelector(".band");
    const tempo = document.querySelector(".zone--tempo");
    const meter = document.querySelector(".zone--meter");
    if (band) { out.push("BAND " + getComputedStyle(band).display + " rows=" + getComputedStyle(band).gridTemplateRows); walk(band,1); }
    if (tempo) { out.push("TEMPO " + getComputedStyle(tempo).display + " rows=" + getComputedStyle(tempo).gridTemplateRows + " areas=" + getComputedStyle(tempo).gridTemplateAreas); walk(tempo,1); }
    if (meter) { out.push("METER " + getComputedStyle(meter).display); walk(meter,1); }
    return out.join("\n");
  });
  console.log("=== width", width, "\n" + info);
  await page.close();
}
await browser.close(); server.close();
