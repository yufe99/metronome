# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-11-30 · 模型 API 套餐额度用完或连不上时，不要立刻放弃或反复重试：等 3~5 小时资源平台重置额度后再试一次。 — owner's words: "如果 API 套餐用完了或连不上，你可以 3~5 个小时再试一次,因为资源平台3~5个小时会重置一次套餐额度" — why: 资源平台每 3~5 小时重置一次套餐额度，提前重试只会再失败一次。 (from dijiang:turn_0d122aefa4c548b5b203)

## Never do
_(none yet)_

## Product decisions
- 2026-12-03 · Maker chose build: One engineering pass on the two metronome routes (/ and /tap-tempo/) plus the shared metronome tool component, plus the site's own live check script. Keep the M — why: The one blocking finding is a plain frontend gap: the working copy contains no data-shipsite-example marker at all (grep returns no matches), so the platform's D24 real-use step for the metronome-meter capability cannot pass; the tool's own (from run_1a239801-1c0)
- 2026-12-03 · 2026-12-04 · Maker chose build: one engineering pass on / and /tap-tempo/ plus small /pricing/ fixes — add a working example control and credit marker to every capability section that takes inputs, correct the site's liv — why: The only blocker was the absent data-shipsite-example marker (the working copy had none at all), while the tool's logic already worked (4/4, 7/8 2+2+3, a 42 ms offset, working share URL, bar counter, tap link carrying the tapped BPM, phone first action at 293p (from run_1a239801-1c0)
- 2026-11-27 · 本站的设计方向定为 Machined plate：浅灰机加工底色 + 白色仪表卡 + carmine（B3122B）只留给动作与拍位灯 + 卡底端用代码绘制的 Maelzel 速度刻度板（指针随 BPM 滑动）作为唯一签名元素；刻意避开参考板默认的近黑面板，因为同工作区的调音台站已经用了那个外观。 — why: evidence T7/T1 与竞品截图：竞品只印速度词，不画刻度板；工作区已有站点用了近黑仪表盘。 (from run_9361f4d2-34a)

## Open issues
- 2026-12-03 · Open with the owner: the contact page still shows hello@metronome.example, a reserved placeholder domain that cannot receive mail, and the site has no domain yet — it needs the owner's real address or domain before launc — why: The tester found the mailto and the "email is the only channel" claim on /contact/ in run_1a239801-1c0; only the owner can supply a working address. (from run_1a239801-1c0)

## Lessons
- 2026-12-03 · A repair counts as done only when the marker is in the working copy: before reporting a marker item fixed, grep the working copy and match the marker in a fresh page, because the meter's real-use step failed two rounds f — why: In run_1a239801-1c0 QA grepped components/lib/app/content for data-shipsite-example and got no matches, though two earlier rounds had reported the meter fixed; the same round also showed the site's live check still asking the meter select for a value it does n (from run_1a239801-1c0)
- 2026-12-03 · The repo's own checks must query what the app really renders and must not assume a focused field: checks/verify-live.mjs must use #bpm-number, #meter-select, #meter-denominator and the range input (give it id="bpm-slider — why: run_4684a1b1-735 real-path tail: TimeoutError waiting for locator('#bpm-slider'), VERIFY_LIVE_EXIT 1 with no report line, measure-layout value null; the tester also found #meter-input and #numerator-input are ids the page never renders. (from run_4684a1b1-735)
- 2026-12-03 · Any change to this site must be verified on the deployed preview URL, not only in the working copy: after the 2026-11-29 and 2026-12-02 build rounds the live site was still unchanged (same phone measurements at y=429, sa — why: run_4684a1b1-735 measured exactly the same positions, attributes and script failures as run_05895500 (href="/", #bpm-number 429..465 h=36, no data-state, TimeoutError on #bpm-slider). (from run_4684a1b1-735)
- 2026-12-02 · On the phone layout the site's own rule is: the first action (the tempo number field #bpm-number) must sit in the upper 422px of a 390×844 screen, be at least 40px tall, and the beats-per-bar controls must share that fir — why: QA run run_05895500-52c-infra-qa measured #bpm-number at y=429-465 (36px tall) on both routes, so "phone first action" reported "bounds 0..422" and the launch was blocked on D01. (from run_05895500-52c-infra-qa)
- 2026-12-02 · The platform's real-use runner drives each [data-capability] section by pressing that section's marked primary action and waiting for that section's marked output to report back; a select, a Reset button or a human-only  — why: 2026-12-02 QA run run_05895500: meter, latency, share and bars all reported "nothing came back" while their logic worked in the browser; the live DOM showed the marked actions were the Signature select, "Tap with the click", "Copy link" and "Reset bar count",  (from run_05895500-52c-infra-qa)
- 2026-11-29 · A paused-sales site must not carry any CTA whose content action is "checkout": the platform renders data-shipsite-checkout from that action in content/*.json, and the build check's free_first_entry_points finding fires o — why: 2026-11-29 build check failed on free_first_entry_points while the source attribute was already removed; the cause was content/pricing.json still carrying action "checkout" plus the "checkout" variant in lib/content.ts's PageCta union. (from run_f2c519c5-30f)
- 2026-11-29 · QA's tool probe (scripts tool-sample-probe.generated.mjs + tool-smoke.mjs) needs six SIBLING capability panels, each with its own data-capability/data-operation and its own enabled primary button; nested wrappers make on — why: Read the QA scripts on disk (/home/runner/.shipsite/qa/scripts-*/) on 2026-11-29: TOOL_SURFACE_SELECTOR = ".capability[data-operation], [data-capability][data-operation]", TOOL_PRIMARY_ACTION_SELECTOR = '.capability-actions button.primary, [data-jtbd-action],  (from run_4a215e4d-b55)
- 2026-11-27 · 对比小节里每条要点末尾的「（依据：…）」只写裸编号（T3、I5、P6）、截图编号（screen 1、draft-render 1）或可测量数字（48px、390px）；写成「对照表 T1」「teardown screen 1」不被检查器识别，且「没有落后项」这类断言句会被点名，必须改写成一条可测量的真实差距。 — why: 2026-11-27 的 check_design 连续三轮只卡这一处：换成裸编号后 passes 才为 true。 (from run_9361f4d2-34a)
