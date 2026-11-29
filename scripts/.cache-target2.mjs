import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://localhost:4173/", { waitUntil: "load" });
const d = await page.evaluate(() => {
  const b = document.querySelector('button[aria-label="Five beats per minute faster"]');
  const r = b.getBoundingClientRect();
  const chain = [];
  let el = b.parentElement;
  while (el) {
    const cs = getComputedStyle(el);
    const q = el.getBoundingClientRect();
    chain.push({ cls: el.className, tag: el.tagName, overflow: cs.overflow, x: q.x, w: q.width, right: q.right });
    el = el.parentElement;
  }
  const r2 = b.getBoundingClientRect();
  return { r: {x:r2.x,w:r2.width,right:r2.right}, chain, docW: document.documentElement.scrollWidth, winW: innerWidth };
});
console.log(JSON.stringify(d, null, 1));
await browser.close();
