import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://localhost:4173/", { waitUntil: "load" });
const d = await page.evaluate(() => {
  const tables = [...document.querySelectorAll("table")].map(t => ({
    headers: [...t.querySelectorAll("thead th")].map(h=>h.textContent.trim()),
    rows: [...t.querySelectorAll("tbody tr")].map(r=>r.children.length)
  }));
  const caps = [...document.querySelectorAll("[data-capability]")].map(c => ({
    cap: c.getAttribute("data-capability"),
    outputs: [...c.querySelectorAll(".capability-output,[data-jtbd-output],[data-tool-output]")].length,
    action: [...c.querySelectorAll("[data-jtbd-action]")].map(a=>({v:a.getAttribute("data-jtbd-action"), txt:a.textContent.trim().slice(0,30)})),
  }));
  const lamps = [...document.querySelectorAll('[data-capability="metronome-meter"] .lamps button')].map(b=>b.getAttribute("aria-label"));
  return { tables, caps, lamps };
});
console.log(JSON.stringify(d, null, 1));
await browser.close();
