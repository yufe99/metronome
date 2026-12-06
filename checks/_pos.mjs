import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const root = path.join(process.cwd(), "dist");
const types = { ".html":"text/html", ".css":"text/css", ".js":"text/javascript", ".svg":"image/svg+xml", ".png":"image/png", ".jpg":"image/jpeg", ".webp":"image/webp", ".json":"application/json", ".txt":"text/plain" };
const server = http.createServer((req,res)=>{
  let p = decodeURIComponent(req.url.split("?")[0]);
  let file = path.join(root, p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    const cand = [path.join(root,p,"index.html"), path.join(root,p+".html"), path.join(root,p+".htm")];
    file = cand.find(f=>fs.existsSync(f)) || path.join(root,"404.html");
  }
  if (!fs.existsSync(file)) { res.writeHead(404); res.end("nf"); return; }
  res.writeHead(200,{ "content-type": types[path.extname(file)]||"application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(4188,r));
const b = await chromium.launch();
const page = await b.newPage({ viewport:{width:1440,height:900} });
await page.goto("http://localhost:4188/", { waitUntil:"networkidle" });
const sels = [".band", ".tool-section", ".instrument", ".zone--tempo", ".readout", ".sliderblock", ".transport", "#bpm-number", ".lamps", ".zone--meter", ".more"];
for (const s of sels) {
  const r = await page.evaluate((sel)=>{ const e=document.querySelector(sel); if(!e) return null; const b=e.getBoundingClientRect(); return {t:Math.round(b.top),b:Math.round(b.bottom)}; }, s);
  console.log(s, JSON.stringify(r));
}
console.log("scrollHeight", await page.evaluate(()=>document.documentElement.scrollHeight));
await b.close(); server.close();
