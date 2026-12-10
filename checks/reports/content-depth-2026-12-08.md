# Content depth report — 2026-12-10

Where the material pool reads shallow, page by page, with the location of each problem and the fix that lands it. Measurements are QA's own 1440px probes on this version; each fix keeps every fact already on the page.

## How to read this

Every finding below has: **Where** — the element, section id and measured position; **Fix** — the concrete change. General rules that apply everywhere:

- A text run longer than 1.5 screens with no picture, figure, table or tool gets one visual anchor per screen: a `<table>` or `<figure>` carrying the numbers the paragraph states (a drift table, a counting table, a process diagram). Facts move, none are cut.
- Reading text gets a measure of 45–90 characters: `max-width: 80ch` on `.section__body`, `p.card__body`, `p.steps__body`, `p.prose`.
- List walls (items opening with a bold phrase and running 30+ words) get a scannable structure: shorter items or a table, keeping every fact.
- A fact stated twice is stated once, in the section where the visitor decides with it.
- Paragraph breaks get at least 0.5em from the spacing scale.

## / (home)

- **Where:** 639 characters of explanation above the tool's bottom at 1440px (limit 240): "Press Start to hear this free online metronome…" 196 chars, "Timing checked on 2026-12-05: across 27 beats a…" 135, "Beat 1 carries the accent. Choose a lamp to cha…" 61, "The Maelzel scale, with the pointer on your tem…" 50. **Fix:** keep one lede and one hint line above the tool; move the limits and privacy notes to one short line below the tool.
- **Where:** from `p.table__checked` "Checked on 2026-11-26." (y=3158) a 420-word, 1761px run with no picture, figure, table or tool. **Fix:** split the accuracy section into a short sentence plus a small table of the measured values (beats, drift, device) — one anchor per screen.
- **Where:** 14 of 24 reading blocks run under 45 characters a line; one paragraph break is 4px after `p.readout__facts.capability-output` (y=978). **Fix:** `max-width: 80ch` on the reading blocks; paragraph spacing from the scale.
- **Where:** `ul.cards` (y=1312) is 6 items averaging 47 words; `ol.steps` (y=2146) is 6 items averaging 33 words. **Fix:** cut each item to its bold phrase plus one sentence, or move the wall to the page whose job it is (guide, FAQ) with a link.
- **Where:** the calibration claim appears twice ("What the tool gives you" section 3 and "Accuracy and limits" section 7). **Fix:** keep it in "Accuracy and limits" only.
- **Where:** the page ends with "Questions", 4.3 screens below the tool, with no way back. **Fix:** end with one short closing section whose action links to `#metronome-instrument`.
- **Where:** the tool holds 11% of the first screen (starts at 353px, 380px wide). **Fix:** give it the screen directly under the headline — up to two lines of lead, one sentence — and move badges and the rest of the lead below it.
- **Where:** the page runs 5467px, 6.1 screens. **Fix:** say each fact once and move depth to the guide pages with links.

## /tap-tempo/

- **Where:** 522 characters above the tool's bottom, led by a 248-char sentence. **Fix:** one lede and one hint line above the tool.
- **Where:** from `h2.section__title` "What the tap tempo shows you" (y=985) 687 words / 2584px with no visual anchor. **Fix:** a table of the last three taps, intervals and resulting BPM beside the text.
- **Where:** 14 of 24 blocks under 45 characters a line; a 4px paragraph break after `p.readout__facts.capability-output` (y=864). **Fix:** measure and spacing fixes as above.
- **Where:** the shortcut list is stated twice (sections 2 and 3). **Fix:** once, in "What the tap tempo shows you".
- **Where:** 1 outbound reference, under the contract's floor of 2. **Fix:** add a second cited reference (a metronome or tap-tempo source) in "How the tap works".

## /pricing/

- **Where:** from `h2` "What the paid practice tools are" (y=677) 607 words / 2192px with no visual anchor. **Fix:** a feature table (tool vs Free vs paid) per screen.
- **Where:** 11 of 22 blocks under 45 characters a line (e.g. y=2212). **Fix:** measure fix.
- **Where:** `ul.cards` (y=485) 6 items averaging 48 words; `ol.steps` (y=1063) 4 items averaging 35 words. **Fix:** scannable structure.
- **Where:** "$3.99" and "17%" are each stated twice. **Fix:** each fact once, in the deciding section.

## /contact/

- **Where:** from `h2` "What happens to a message you send" (y=861) 260 words / 899px with no visual anchor. **Fix:** the send path as a 3-step figure or numbered list with the reply time beside each step.
- **Where:** 4 of 9 blocks under 45 characters a line (y=628). **Fix:** measure fix.
- **Where:** `ul.cards` (y=485) 3 items averaging 39 words. **Fix:** shorter items.

## /privacy/

- **Where:** from `h2` "What this site collects" (y=906) 780 words / 2897px with no visual anchor. **Fix:** a "what is collected / why / how long" table.
- **Where:** one 4px paragraph break after `p.table__checked` (y=3034). **Fix:** spacing from the scale.
- **Where:** the "no account" claim appears twice (sections 2 and 3). **Fix:** once.

## /about/

- **Where:** 274 characters above the tool's bottom, including a 126-word lead. **Fix:** one lede and one hint line above the tool.
- **Where:** from `h2` "A metronome, not a music service" (y=981) 510 words / 2141px with no visual anchor. **Fix:** a short table of what the tool is and is not.
- **Where:** 6 of 11 blocks under 45 characters a line. **Fix:** measure fix.
- **Where:** `ol.steps` (y=485) 5 items averaging 38 words. **Fix:** scannable structure.

## /refund-policy/

- **Where:** 339 characters above the tool's bottom, led by a 159-word lead. **Fix:** one lede and one hint line.
- **Where:** from `h2` "Write to the contact page" (y=885) 289 words / 1013px with no visual anchor. **Fix:** a 3-step reply-path figure.
- **Where:** one 4px paragraph break after `p.table__checked` (y=3260). **Fix:** spacing fix.
- **Where:** `ul.cards` (y=485) 3 items averaging 38 words. **Fix:** shorter items.

## /accuracy/

- **Where:** from `h2` "The free metronome has no account and no server" (y=936) 445 words / 1886px with no visual anchor. **Fix:** a measured-values table (device, beats, drift) beside the text.
- **Where:** one 4px paragraph break after `p.table__checked` (y=3057). **Fix:** spacing fix.
- **Where:** `ul.cards` (y=485) 3 items averaging 40 words. **Fix:** shorter items.

## /methodology/

- **Where:** "metronome accuracy" density 0.0% (839 rendered words). **Fix:** name it once where a new sentence says something new about it.
- **Where:** from `h2` "Use a known steady recording" (y=1775) 385 words / 1426px with no visual anchor. **Fix:** a calibration-steps figure.
- **Where:** one 4px paragraph break after `p.table__checked` (y=3212). **Fix:** spacing fix.
- **Where:** `ul.cards` (y=485) 3 items averaging 39 words. **Fix:** shorter items.

## /time-signatures/

- **Where:** from `h2` "4/4: the meter most practice happens in" (y=937) 546 words / 2551px with no visual anchor. **Fix:** a counting table per meter (beats, where the accent sits, what to count).
- **Where:** 6 of 15 blocks under 45 characters a line (y=999). **Fix:** measure fix.
- **Where:** "4 beat" stated 3 times, "7 beat" 3 times. **Fix:** once each, in the section where the visitor decides with it.

## /subdivisions/

- **Where:** from `h2` "What a subdivision actually is" (y=936) 689 words / 2895px with no visual anchor. **Fix:** a clicks-per-beat table (straight eighths, triplets, sixteenths, swing).
- **Where:** 12 of 21 blocks under 45 characters a line (y=2212). **Fix:** measure fix.
- **Where:** `ul.cards` (y=485) 3 items averaging 35 words; `ol.steps` (y=908) 4 items averaging 31 words. **Fix:** scannable structure.
- **Where:** "100 bpm" stated 5 times, "60 bpm" 4 times, clicks-per-beat claim twice. **Fix:** once each.

## /practice-with-a-metronome/

- **Where:** from `h2` "Four mistakes that make practice fail" (y=1974) 1319px / 261 words with no visual anchor. **Fix:** the four mistakes as a table (mistake, fix).
- **Where:** 12 of 21 blocks under 45 characters a line; a lead wrapping with a 157px last line under its 714px one (y=1521). **Fix:** measure fix plus `text-wrap: balance` on the lead.
- **Where:** `ul.cards` (y=485) 3 items averaging 37 words; `ol.steps` (y=968) 6 items averaging 42 words. **Fix:** scannable structure.

## Site-wide

- Every page's reading blocks get `max-width: 80ch`.
- Every paragraph break gets at least 0.5em.
- Every text run over 1.5 screens gets a table, figure or tool beside it.
