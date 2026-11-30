// scratch: where does the tool loop sit, and which controls fall below the fold?
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve("dist");
const types = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon",
  ".txt": "text/plain", ".woff2": "font/woff2",
};
const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || "/").split("?")[0]);
  let f = path.join(root, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, "index.html");
  res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" });
  res.end(fs.readFileSync(f));
});
await new Promise((r) => server.listen(4188, r));

const browser = await chromium.launch();
for (const [route, width, height] of [["/", 1440, 900], ["/tap-tempo/", 1440, 900], ["/", 390, 844]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`http://localhost:4188${route}`, { waitUntil: "networkidle" });
  const data = await page.evaluate(({ width, height }) => {
    const out = { below: [], marks: {} };
    const push = (label, el) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      out.marks[label] = `${Math.round(r.top)}..${Math.round(r.bottom)}`;
    };
    const tool = document.querySelector(".instrument");
    push("instrument", tool);
    push("band", document.querySelector(".band, .section--lead"));
    const sel = ".instrument input, .instrument select, .instrument button, .instrument summary, .instrument a[href]";
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      const name = (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 28);
      const key = `${el.tagName.toLowerCase()}${el.className ? "." + String(el.className).split(" ")[0] : ""}`;
      out.below.push(`${key} "${name}" ${Math.round(r.top)}..${Math.round(r.bottom)}${r.bottom > height ? "  << BELOW" : ""}`);
    }
    push("bpm", document.querySelector("[data-tool-input=\"bpm\"]"));
    push("slider", document.querySelector("input[type=\"range\"]"));
    push("start", document.querySelector("[data-primary]"));
    push("tappad", document.querySelector(".tapbtn, .tapstrip button"));
    push("lamps", document.querySelector(".lamps"));
    push("lampshint", document.querySelector(".lamps__hint"));
    push("beatselect", document.querySelector("[data-tool-input=\"beats\"]"));
    push("more", document.querySelector(".more > summary"));
    return out;
  }, { width, height });
  console.log(`=== ${route} @${width}`);
  console.log("marks:", JSON.stringify(data.marks));
  console.log(data.below.filter((b) => b.includes("BELOW")).join("\n") || "  (all controls above the fold)");
  await page.close();
}
await browser.close();
server.close();
