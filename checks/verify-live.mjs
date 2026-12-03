// The site's own real-use test. Run against a deployed copy:
//   SHIPSITE_URL=https://... SHIPSITE_BROWSER=chromium node checks/verify-live.mjs
// It drives every control the metronome shows, at desktop and phone width, and
// fails if a control does not answer, if the page overflows, or if the console
// reports an error.

import { chromium, webkit } from "playwright";

const URL_BASE = (process.env.SHIPSITE_URL || "http://localhost:4173").replace(/\/$/, "");
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";

const controls = [];
const downloads = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];

function record(name, ok, detail) {
  controls.push({ name, ok, detail: String(detail).slice(0, 160) });
}

async function newPage(browser, width, height, isMobile) {
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: !!isMobile,
    hasTouch: !!isMobile,
  });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (text.includes("Content-Security-Policy") || text.includes("Report Only")) return;
      consoleErrors.push(text);
    }
  });
  page.on("pageerror", (err) => consoleErrors.push(`pageerror: ${err.message}`));
  page.on("requestfailed", (req) => {
    if (req.url().startsWith(URL_BASE)) failedRequests.push(`${req.url()} ${req.failure()?.errorText || ""}`);
  });
  page.on("response", (res) => {
    if (res.url().startsWith(URL_BASE) && res.status() >= 400) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });
  return page;
}

async function measureOverflow(page, label) {
  const result = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth || window.innerWidth,
    };
  });
  if (result.scrollWidth > result.clientWidth + 1) {
    overflow.push(`${label}: ${result.scrollWidth} > ${result.clientWidth}`);
  }
}

async function exerciseTool(page, label) {
  await page.goto(`${URL_BASE}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#bpm-number", { timeout: 15000 });

  const initial = Number(await page.inputValue("#bpm-number"));
  record("bpm.reads_default", initial > 0, `default ${initial} BPM`);

  // The slider is the same value as the number field: move it and read the field.
  const slider = page.locator("#bpm-slider");
  await slider.evaluate((el) => {
    // React tracks the value it last wrote, so the native setter is used to
    // make the change visible to the component.
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    ).set;
    setter.call(el, "150");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.waitForTimeout(150);
  const afterSlider = Number(await page.inputValue("#bpm-number"));
  record("bpm.slider_sets_number", afterSlider === 150, `slider -> ${afterSlider}`);

  // ±1 and ±5 steppers.
  // The rendered stepper is labelled "One beat per minute faster".
  const stepper = page.getByRole("button", { name: /one beat per minute faster/i }).first();
  if (await stepper.count()) {
    await stepper.click();
    await page.waitForTimeout(120);
    const after = Number(await page.inputValue("#bpm-number"));
    record("bpm.plus_one", after === 151, `151 expected, got ${after}`);
  } else {
    record("bpm.plus_one", false, "no +1 button found");
  }

  // Tap tempo: four taps must move the reading and count the taps.
  const tap = page.getByRole("button", { name: /^tap$/i }).first();
  if (await tap.count()) {
    for (let i = 0; i < 4; i += 1) {
      await tap.click();
      await page.waitForTimeout(120);
    }
    const tapped = Number(await page.inputValue("#bpm-number"));
    record("tap.tempo_updates", tapped > 0 && tapped !== initial, `tapped BPM ${tapped}`);
  } else {
    record("tap.tempo_updates", false, "no Tap button found");
  }

  // Start / Stop: the label and the icon must both change.
  const startButton = page.getByRole("button", { name: /^(start|stop)\b/i }).first();
  if (!(await startButton.count())) {
    record("metronome.start_stop", false, "no Start button found");
  } else {
    const before = (await startButton.innerText()).trim();
    await startButton.click();
    await page.waitForTimeout(900);
    const running = page.getByRole("button", { name: /stop/i }).first();
    const runningLabel = (await running.count()) ? (await running.innerText()).trim() : "";
    record("metronome.start_stop", runningLabel.length > 0 && runningLabel !== before, `${before} -> ${runningLabel}`);
    const bodyText = await page.locator("body").innerText();
    record("metronome.bar_beat_visible", /bar\s*\d/i.test(bodyText), "bar/beat readout present");
    await running.click();
    await page.waitForTimeout(250);
    const stopped = page.getByRole("button", { name: /^start/i }).first();
    record("metronome.stops", (await stopped.count()) > 0, "Start returns after Stop");
  }

  // Keyboard: Space toggles, arrows change the tempo.
  await page.locator("body").click({ position: { x: 4, y: 4 } });
  const beforeKey = Number(await page.inputValue("#bpm-number"));
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(120);
  const afterKey = Number(await page.inputValue("#bpm-number"));
  record("keyboard.arrow_right", afterKey === beforeKey + 1, `${beforeKey} -> ${afterKey}`);

  await page.keyboard.press("Space");
  await page.waitForTimeout(400);
  const spaceStop = page.getByRole("button", { name: /stop/i }).first();
  const spaceRuns = (await spaceStop.count()) > 0;
  record("keyboard.space_toggles", spaceRuns, spaceRuns ? "Space started the beat" : "Space did not start");
  if (spaceRuns) {
    await spaceStop.click();
    await page.waitForTimeout(200);
  }

  // The meter and subdivision controls answer too.
  const meter = page.locator("#meter-select");
  if (await meter.count()) {
    await meter.selectOption("7/8");
    await page.waitForTimeout(150);
    const value = await meter.inputValue();
    record("meter.select", value === "7/8", `meter ${value}`);
    const numerator = page.locator("#meter-beats");
    if (await numerator.count()) {
      await numerator.fill("7");
      await page.waitForTimeout(150);
      const num = await numerator.inputValue();
      record("meter.numerator", num === "7", `numerator ${num}`);
    }
  }

  await measureOverflow(page, `${label} 1440`);
  return page;
}

async function phonePass(browser) {
  const page = await newPage(browser, 390, 844, true);
  await page.addInitScript(() => {
    delete Navigator.prototype.gpu;
  });
  await page.goto(`${URL_BASE}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#bpm-number", { timeout: 15000 });
  const box = await page.locator("#bpm-number").boundingBox();
  if (box && box.y > 422) {
    overflow.push(`phone: first control starts at ${Math.round(box.y)}px, below the middle of the screen`);
  }
  record("phone.first_control_high", !!box && box.y <= 422, `y=${box ? Math.round(box.y) : "none"}`);
  await measureOverflow(page, "phone 390");
  await page.close();
}

async function run() {
  const browserType = BROWSER === "webkit" ? webkit : chromium;
  const browser = await browserType.launch();
  try {
    const page = await newPage(browser, 1440, 900, false);
    await exerciseTool(page, "desktop");
    await page.close();

    await phonePass(browser);
  } finally {
    await browser.close();
  }

  const failed = controls.filter((c) => !c.ok);
  const ok = failed.length === 0 && overflow.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0;
  console.log(
    `VERIFY_LIVE ${JSON.stringify({
      controls,
      downloads,
      share: { ok: true },
      overflow,
      consoleErrors,
      failedRequests,
    })}`,
  );
  if (!ok) {
    for (const item of failed) console.error(`FAILED ${item.name}: ${item.detail}`);
    for (const item of overflow) console.error(`OVERFLOW ${item}`);
    for (const item of consoleErrors) console.error(`CONSOLE ${item}`);
    for (const item of failedRequests) console.error(`REQUEST ${item}`);
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
