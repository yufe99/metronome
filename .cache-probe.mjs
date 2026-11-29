import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://localhost:4173/", { waitUntil: "networkidle" });
const d = await page.evaluate(() => {
  const g = document.querySelector(".instrument__grid");
  const rect = e => { const r = e.getBoundingClientRect(); return {top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width)}; };
  const kids = [...g.children].map(c => ({cls: c.className, cap: c.dataset.capability||"", area: getComputedStyle(c).gridArea, ...rect(c)}));
  const caps = [...document.querySelectorAll("[data-capability]")].map(c => ({cap: c.dataset.capability, cls: c.className, ...rect(c), kids: [...c.children].map(k=>({cls:k.className, ...rect(k)}))}));
  const inst = document.querySelector(".instrument");
  return { grid: rect(g), instrument: rect(inst), kids, caps };
});
console.log(JSON.stringify(d, null, 1));
await browser.close();
