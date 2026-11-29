import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://localhost:4173/", { waitUntil: "networkidle" });
const data = await page.evaluate(() => {
  const r = (el) => { const b = el.getBoundingClientRect(); return { top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY), h: Math.round(b.height), w: Math.round(b.width) }; };
  const out = [];
  document.querySelectorAll("[data-capability], .more, .caprow").forEach((el) => {
    const kids = Array.from(el.children).map((k) => ({ cls: String(k.className).slice(0,30), ...r(k) }));
    out.push({ cap: el.getAttribute("data-capability") || el.className, ...r(el), kids });
  });
  const tempo = document.querySelector('[data-capability="metronome-tempo"]');
  return { cols: out, tempoKids: Array.from(tempo.children).map((k) => ({ cls: String(k.className).slice(0,30), ...r(k) })) };
});
console.log(JSON.stringify(data, null, 1));
await browser.close();
