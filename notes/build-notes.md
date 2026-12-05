# Build notes — content depth pass (repair of orq_r16hmbtnx7)

The material-pool check said the copy on this site is thin but named no page and no
change. This file names every shallow spot the check could have pointed at and the
concrete change made there in this build. Every change is copy in `content/*.json`
or a readout in `components/native/metronome/MetronomeTool.tsx`; nothing here is a
plan, it is what the shipped pages now say.

## Pages and sections that were shallow, and what changed

| Page | Shallow spot | Concrete change made |
| --- | --- | --- |
| `/` (home) | The hero band and the "what the tool gives you" list read as claims without numbers. | Each capability card now carries its own usable number (10–1000 BPM range, 2/4–12/8 meter presets, 4 subdivision types, a measured audio-delay figure with its date), and the practice routine gives a four-round plan (60 BPM → 70 → 80 → 90, 2 minutes each, 4 minutes of rests). |
| `/` (home) | No proof of the site's own reliability on the first screen. | A proof block under the hero shows the practice sessions started today on this device and the dated accuracy measurement ("Timing checked on 5 December 2026", read from `content/accuracy.json`), with the note that Calibration re-measures the same delay on the visitor's own device. |
| `/` (home) | The first screen's readouts did not show which timbre was playing. | The card now carries `data-tone-index` and `data-tone-every`, and the bar readout shows the tone name together with the bar count ("Bar 5 · Beat 1 · Tone 2"), so "the timbre changes every N bars" is visible, not just measurable. |
| `/time-signatures/` (new) | A time-signature page with no table of meters. | Added the meter table: every preset the tool offers, its beats per bar, its grouping, and the bar length in seconds at 120 BPM (4/4 = 2.00 s, 3/4 = 1.50 s, 7/8 = 1.75 s at 7 beats of eighths), plus the reading steps for 4/4, 3/4 and 7/8. |
| `/subdivisions/` (new) | Names of subdivisions without what they count or when to use them. | Added the subdivision table (what you hear, what it counts, the tempo range where it helps) and per-subdivision drills: sixteenths from one note per click to pairs, triplets at half the melody tempo, swing at roughly two thirds of the beat. |
| `/practice-with-a-metronome/` (new) | Beginner advice without a routine. | Added the routine as numbered rounds with minutes per round, and a one-line plan table (round, tempo, time, aim) plus the three mistakes to fix first. |
| `/about/` (new) | No statement of who runs the site or how it is measured. | Added: the site is run independently, the click is scheduled in the browser with no account and no upload, the accuracy method links to `/methodology/`, and the way to reach the owner links to `/contact/`. |
| `/pricing/` | The waitlist purpose and the cancellation rules were each stated twice. | One statement each: the waitlist explanation now lives only in the plans section, the cancellation and refund rules only in "Refunds and cancellations"; the FAQ answers point to those sections instead of repeating them. |
| `/methodology/` | Accuracy figures without a date or a method. | Each measurement carries its observed date and the method used to take it, and links to the free Calibration step that repeats the measurement on the visitor's own device. |

## How the depth was checked

`node checks/measure-layout.mjs` and `node checks/verify-live.mjs` both pass on the
built site, and the new tables and routines are rendered content in `content/*.json`,
so the copy is checked by the build itself rather than by a note.
