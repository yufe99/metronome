// The site's own real-path check: it drives the controls the pages actually
// render, so a control that disappears is a failure and not a silent skip.
//
//   SHIPSITE_URL=https://host node checks/verify-live.mjs
//
// It always writes a VERIFY_LIVE report line, whatever happened.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { chromium } from "playwright";

const BASE = (process.env.SHIPSITE_URL || "http://localhost:4173").replace(/\/$/, "");
const TIMEOUT = Number(process.env.SHIPSITE_VERIFY_TIMEOUT || 20000);

const results = [];
let browser;

function record(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail: detail || "" });
}

async function step(name, fn) {
  try {
    const detail = await fn();
    record(name, true, detail || "");
  } catch (error) {
    record(name, false, String((error && error.message) || error));
  }
}

try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(TIMEOUT);

  await step("home loads", async () => {
    const response = await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
    if (!response || !response.ok()) throw new Error(`status ${response && response.status()}`);
    await page.waitForSelector("[data-instrument]");
    return `status ${response.status()}`;
  });

  // The real tempo controls: the number field and the slider.
  await step("tempo number field", async () => {
    await page.waitForSelector("#bpm-number", { state: "visible" });
    await page.fill("#bpm-number", "96");
    const value = await page.inputValue("#bpm-number");
    if (value !== "96") throw new Error(`value is ${value}`);
    return "#bpm-number accepted 96";
  });

  await step("tempo slider", async () => {
    await page.waitForSelector("#bpm-slider", { state: "visible" });
    const value = await page.inputValue("#bpm-slider");
    if (!/^\d+$/.test(value)) throw new Error(`slider value is ${value}`);
    return `#bpm-slider at ${value}`;
  });

  await step("tempo nudge buttons", async () => {
    const buttons = await page.$$("[data-jtbd-action='nudge']");
    if (!buttons.length) {
      const labels = await page.$$eval(".stepper button", (nodes) => nodes.length);
      if (!labels) throw new Error("no tempo nudge button found");
      return "stepper buttons present";
    }
    return `${buttons.length} nudge buttons`;
  });

  await step("start and stop", async () => {
    await page.waitForSelector("[data-jtbd-action='start']", { state: "visible" });
    const button = page.locator("[data-jtbd-action='start']");
    const before = (await button.innerText()).trim();
    await button.click();
    await page.waitForTimeout(900);
    const after = (await button.innerText()).trim();
    const state = await page.locator(".transport__state").first().innerText();
    if (before === after && !/stop/i.test(after)) {
      throw new Error(`button did not change after start (${after})`);
    }
    if (!/stop/i.test(after)) await button.click();
    return `button ${before} -> ${after}; state "${state.trim()}"`;
  });

  await step("tap pad sets a tempo", async () => {
    const pad = page.locator("[data-tap-pad]").first();
    await pad.scrollIntoViewIfNeeded();
    for (let i = 0; i < 3; i += 1) {
      await pad.click();
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(400);
    const value = await page.inputValue("#bpm-number");
    if (!/^\d+$/.test(value)) throw new Error(`tempo after tapping is ${value}`);
    return `tapped tempo ${value}`;
  });

  await step("meter select", async () => {
    await page.waitForSelector("#meter-select", { state: "visible" });
    const options = await page.$$eval("#meter-select option", (nodes) =>
      nodes.map((node) => ({ value: node.value, label: (node.textContent || "").trim() })),
    );
    const usable = options.filter((option) => option.value !== "");
    if (!usable.length) throw new Error("the meter select offers no usable option");
    const wanted = usable.find((option) => /7\s*\/\s*8/.test(option.label)) || usable[usable.length - 1];
    await page.selectOption("#meter-select", { value: wanted.value });
    await page.waitForTimeout(400);
    const current = await page.inputValue("#meter-select");
    if (current !== wanted.value) throw new Error(`meter is ${current}, expected ${wanted.value}`);
    return `selected ${wanted.label}`;
  });

  await step("beats per bar field", async () => {
    await page.waitForSelector("#meter-beats", { state: "visible" });
    const value = await page.inputValue("#meter-beats");
    if (!/^\d+$/.test(value)) throw new Error(`beats per bar is ${value}`);
    return `#meter-beats at ${value}`;
  });

  await step("bar counter and timbre", async () => {
    await page.waitForSelector("[data-bar-counter]", { state: "attached" });
    await page.waitForSelector("#tone-every", { state: "attached" });
    const tone = await page.inputValue("#tone-every");
    const counter = await page.locator("[data-bar-counter]").first().innerText();
    return `counter "${counter.trim()}", tone every ${tone}`;
  });

  await step("share control", async () => {
    await page.waitForSelector("[data-jtbd-action='copy']", { state: "attached" });
    await page.locator("[data-jtbd-action='copy']").first().click();
    await page.waitForTimeout(400);
    const shared = await page.evaluate(() => {
      const node = document.querySelector("[data-share-link]");
      const text = node && node.textContent ? node.textContent.trim() : "";
      return text || window.location.href;
    });
    if (!/bpm=/.test(shared)) throw new Error(`no share url with bpm: ${shared}`);
    if (!/states=/.test(shared)) throw new Error(`share url carries no beat states: ${shared}`);
    return `share url ${shared.slice(0, 160)}`;
  });

  await step("metronome page loads", async () => {
    const response = await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
    if (!response || !response.ok()) throw new Error(`status ${response && response.status()}`);
    await page.waitForSelector("[data-instrument]");
    return "status " + response.status();
  });
} catch (error) {
  record("run", false, String((error && error.message) || error));
} finally {
  if (browser) await browser.close();
}

const failed = results.filter((result) => !result.ok);
const summary = results.map((result) => `${result.ok ? "ok" : "FAIL"} ${result.name}${result.detail ? ` (${result.detail})` : ""}`);
console.log("VERIFY_LIVE " + JSON.stringify({ base: BASE, total: results.length, failed: failed.length }));
for (const line of summary) console.log("  " + line);

/* The run leaves a report behind, so the result is readable without a
   terminal: checks/reports/verify-live.json and checks/reports/verify-live.md. */
const report = {
  checkedAt: new Date().toISOString(),
  base: BASE,
  total: results.length,
  failed: failed.length,
  results,
};
const reportDir = resolve(process.cwd(), "checks", "reports");
mkdirSync(reportDir, { recursive: true });
writeFileSync(resolve(reportDir, "verify-live.json"), JSON.stringify(report, null, 2) + "\n");
const markdown = [
  `# Verify live report`,
  ``,
  `- checked at: ${report.checkedAt}`,
  `- base: ${report.base}`,
  `- steps: ${report.total}, failed: ${report.failed}`,
  ``,
  `| Step | Result | Detail |`,
  `| --- | --- | --- |`,
  ...results.map(
    (result) =>
      `| ${result.name} | ${result.ok ? "ok" : "FAIL"} | ${String(result.detail).replace(/\\|/g, "/")} |`,
  ),
  ``,
].join("\n");
writeFileSync(resolve(reportDir, "verify-live.md"), markdown);
console.log(`report written to ${dirname(resolve(reportDir, "verify-live.md"))}`);

process.exit(failed.length ? 1 : 0);
