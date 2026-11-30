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
- 2026-11-29 · Maker chose build: Fix the launch blockers on the two metronome routes in one pass, without changing the design direction (Machined plate: light machined ground, white instrument — why: Every blocking finding is a defect in the built pages and the built tool, not a wrong plan or a wrong look: the QA agent and the tester both routed all ten to frontend, the tool's own logic already works in the browser (the tester got "4/4" (from run_f2c519c5-30f-infra-qa)
- 2026-11-27 · 本站的设计方向定为 Machined plate：浅灰机加工底色 + 白色仪表卡 + carmine（B3122B）只留给动作与拍位灯 + 卡底端用代码绘制的 Maelzel 速度刻度板（指针随 BPM 滑动）作为唯一签名元素；刻意避开参考板默认的近黑面板，因为同工作区的调音台站已经用了那个外观。 — why: evidence T7/T1 与竞品截图：竞品只印速度词，不画刻度板；工作区已有站点用了近黑仪表盘。 (from run_9361f4d2-34a)

## Open issues
_(none yet)_

## Lessons
- 2026-11-29 · The site's own check scripts (checks/verify-live.mjs, checks/measure-layout.mjs) query DOM ids that must exist in the app; when an id changes in the component, the checks change with it or the check fails for a reason th — why: Both scripts waited for "#bpm-input" while the BPM field is id="bpm-number", so VERIFY_LIVE timed out on both browsers and the phone first-action measure read bounds 0..422 (out of bounds) — a broken baseline that hid the real mobile layout story. (from run_f2c519c5-30f-infra-qa)
- 2026-11-29 · Every [data-capability] section of the metronome tool must carry its own marked output region (data-tool-output or .capability-output or data-jtbd-output) and its data-jtbd-action must sit on the control that performs th — why: The platform's real-use run reads only those markers; with them missing the meter and subdivision runs waited 276.7 s and 20 s and reported "nothing came back", blocking the launch on the frozen criteria D02 and D03 even though the logic worked in the browser. (from run_f2c519c5-30f-infra-qa)
- 2026-11-29 · A paused-sales site must not carry any CTA whose content action is "checkout": the platform renders data-shipsite-checkout from that action in content/*.json, and the build check's free_first_entry_points finding fires o — why: 2026-11-29 build check failed on free_first_entry_points while the source attribute was already removed; the cause was content/pricing.json still carrying action "checkout" plus the "checkout" variant in lib/content.ts's PageCta union. (from run_f2c519c5-30f)
- 2026-11-29 · QA's tool probe (scripts tool-sample-probe.generated.mjs + tool-smoke.mjs) needs six SIBLING capability panels, each with its own data-capability/data-operation and its own enabled primary button; nested wrappers make on — why: Read the QA scripts on disk (/home/runner/.shipsite/qa/scripts-*/) on 2026-11-29: TOOL_SURFACE_SELECTOR = ".capability[data-operation], [data-capability][data-operation]", TOOL_PRIMARY_ACTION_SELECTOR = '.capability-actions button.primary, [data-jtbd-action],  (from run_4a215e4d-b55)
- 2026-11-27 · 对比小节里每条要点末尾的「（依据：…）」只写裸编号（T3、I5、P6）、截图编号（screen 1、draft-render 1）或可测量数字（48px、390px）；写成「对照表 T1」「teardown screen 1」不被检查器识别，且「没有落后项」这类断言句会被点名，必须改写成一条可测量的真实差距。 — why: 2026-11-27 的 check_design 连续三轮只卡这一处：换成裸编号后 passes 才为 true。 (from run_9361f4d2-34a)
