import { chromium } from "playwright";
const base = process.env.BASE || "http://localhost:4173";
const routes = (process.env.ROUTES || "/,/tap-tempo/").split(",");
const width = Number(process.env.W || 1440);
const height = Number(process.env.H || 900);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
for (const route of routes) {
  await page.goto(base + route, { waitUntil: "networkidle" });
  const data = await page.evaluate(() => {
    const rect = (el) => {
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top + window.scrollY), bottom: Math.round(r.bottom + window.scrollY), h: Math.round(r.height) };
    };
    const interactive = Array.from(document.querySelectorAll("input, select, button, [data-jtbd-action], a[href], summary, [data-tool-input]")).map((el) => ({
      tag: el.tagName.toLowerCase(),
      label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40),
      cls: typeof el.className === "string" ? el.className.slice(0, 40) : "",
      ...rect(el),
    }));
    const inst = document.querySelector("[data-instrument]");
    const grid = document.querySelector(".instrument__grid");
    const lead = document.querySelector(".band, .section--lead");
    const h1 = document.querySelector("h1");
    return {
      instrument: inst ? rect(inst) : null,
      grid: grid ? rect(grid) : null,
      lead: lead ? rect(lead) : null,
      h1: h1 ? rect(h1) : null,
      below: interactive.filter((e) => e.bottom > 900).slice(0, 40),
      scrollH: document.documentElement.scrollHeight,
    };
  });
  console.log("=== " + route);
  console.log(JSON.stringify(data, null, 1));
}
await browser.close();
