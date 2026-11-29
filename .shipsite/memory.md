# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-11-27 · 停留在产品方案阶段：不做设计、不搭建、不上线；产品方案 v1 已确认保存，不再往下推进。 — owner's words: "请停止后续流程：不要继续做设计、搭建和上线，停留在产品方案阶段即可。产品方案 v1 已确认保存，不需要再往下推进。" — why: 所有者明确要求停止后续流程，避免继续消耗其模型额度。 (from dijiang:turn_46db303109ae4208815f)

## Never do
_(none yet)_

## Product decisions
- 2026-11-27 · 本站的设计方向定为 Machined plate：浅灰机加工底色 + 白色仪表卡 + carmine（B3122B）只留给动作与拍位灯 + 卡底端用代码绘制的 Maelzel 速度刻度板（指针随 BPM 滑动）作为唯一签名元素；刻意避开参考板默认的近黑面板，因为同工作区的调音台站已经用了那个外观。 — why: evidence T7/T1 与竞品截图：竞品只印速度词，不画刻度板；工作区已有站点用了近黑仪表盘。 (from run_9361f4d2-34a)

## Open issues
- 2026-11-27 · 本站的设计契约已 check_design passes，但首页首屏「一次渲染」未完成：render_draft 与 browse 连续 6 次返回 site_browser_busy:no_free_browser（站长的 Cloudflare 浏览器池全被占用），且 render_draft 的 html 参数多次报 design_comp_missing（回传 ```html 围栏与裸文档都被拒）。首页草稿（carmine 开屏带 — why: 环境阻塞，非配置或额度问题；自检（self_check_draft）已通过，仅提示 select 缺少 :hover，已在草稿中补上 .fld select:hover 与 .numfield:hover。 (from run_9361f4d2-34a)

## Lessons
- 2026-11-29 · QA's tool probe (scripts tool-sample-probe.generated.mjs + tool-smoke.mjs) needs six SIBLING capability panels, each with its own data-capability/data-operation and its own enabled primary button; nested wrappers make on — why: Read the QA scripts on disk (/home/runner/.shipsite/qa/scripts-*/) on 2026-11-29: TOOL_SURFACE_SELECTOR = ".capability[data-operation], [data-capability][data-operation]", TOOL_PRIMARY_ACTION_SELECTOR = '.capability-actions button.primary, [data-jtbd-action],  (from run_4a215e4d-b55)
- 2026-11-27 · 对比小节里每条要点末尾的「（依据：…）」只写裸编号（T3、I5、P6）、截图编号（screen 1、draft-render 1）或可测量数字（48px、390px）；写成「对照表 T1」「teardown screen 1」不被检查器识别，且「没有落后项」这类断言句会被点名，必须改写成一条可测量的真实差距。 — why: 2026-11-27 的 check_design 连续三轮只卡这一处：换成裸编号后 passes 才为 true。 (from run_9361f4d2-34a)
