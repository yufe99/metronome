import { chromium } from "playwright";
const base = "http://localhost:4173";
const browser = await chromium.launch();
for (const w of [1440, 390]) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 } });
  await page.goto(base + "/", { waitUntil: "load" });
  const data = await page.evaluate(() => {
    const b = document.querySelector('button[aria-label="Five beats per minute faster"]');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    const cs = getComputedStyle(b);
    return { r: {x:r.x,y:r.y,w:r.width,h:r.height}, font: cs.fontSize, cls: b.className,
      parent: b.parentElement.className,
      parentW: b.parentElement.getBoundingClientRect().width,
      sibs: [...b.parentElement.children].map(c=>{const q=c.getBoundingClientRect();return {t:c.textContent.trim(), x:q.x, w:q.width};}) };
  });
  console.log(w, JSON.stringify(data));
  await page.close();
}
await browser.close();
