// scratch measurement of the tool loop at 1440x900 and 390x844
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
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".txt": "text/plain",
  ".xml": "application/xml",
};
const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || "/").split("?")[0]);
  let file = path.join(root, p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(root, "index.html");
  }
  if (p.endsWith("/") && fs.existsSync(path.join(root, p, "index.html"))) {
    file = path.join(root, p, "index.html");
  }
  const body = fs.readFileSync(file);
  res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  res.end(body);
});
await new Promise((r) => server.listen(4174, r));

const browser = await chromium.launch();
for (const [route, width, height] of [["/", 1440, 900], ["/tap-tempo/", 1440, 900], ["/", 390, 844]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`http://localhost:4174${route}`, { waitUntil: "networkidle" });
  const info = await page.evaluate(() => {
    const out = [];
    const push = (label, el) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      out.push(`${label}: ${Math.round(r.top)}..${Math.round(r.bottom)} h=${Math.round(r.height)}`);
    };
    const tool = document.querySelector("[data-instrument]");
    const inputs = [...document.querySelectorAll("[data-tool-input]")];
    const actions = [...document.querySelectorAll("[data-jtbd-action]")];
    const first = inputs[0];
    const last = actions[actions.length - 1];
    push("header", document.querySelector("header"));
    push("band", document.querySelector(".band"));
    push("instrument", tool);
    push("first-input", first);
    push("last-action", last);
    push("more", document.querySelector(".instrument__grid > .more"));
    push("caprow", document.querySelector(".caprow"));
    push("plate", document.querySelector(".plate"));
    push("keyhint", document.querySelector(".keyhint"));
    const over = [...document.querySelectorAll("body *")].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
    }).slice(0, 5).map((el) => el.className + " " + Math.round(el.getBoundingClientRect().left) + ".." + Math.round(el.getBoundingClientRect().right));
    return { out, loopTop: first ? Math.round(first.getBoundingClientRect().top) : -1, loopBottom: last ? Math.round(last.getBoundingClientRect().bottom) : -1, over };
  });
  console.log(`=== ${route} @${width}`);
  console.log(info.out.join("\n"));
  console.log("loop:", info.loopTop, "->", info.loopBottom, info.loopBottom <= height ? "OK" : "BELOW FOLD");
  if (info.over.length) console.log("overflow:", info.over.join(" | "));
  await page.screenshot({ path: `shots/tool-${route.replace(/\//g, "_")}-${width}.jpg`, type: "jpeg", quality: 70 });
  await page.close();
}
await browser.close();
server.close();
