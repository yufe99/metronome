import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { SiteFooter, SiteHeader, SkipLink } from "../site/SiteChrome";
import MetronomeTool, { type MetronomePreset } from "./metronome/MetronomeTool";
import PracticeTimer from "./metronome/PracticeTimer";
import { InlineText, CtaRow, FaqView, SectionView, type LocalContent } from "./blocks";

/**
 * The instrument / timer landing pages (/metronome-for-piano/,
 * /metronome-for-guitar/, /metronome-timer/): the same metronome engine as
 * the home page, opened on a preset that fits the instrument, with the tool
 * on the first screen and the practice guidance below it. The timer page
 * adds the countdown card above the tool, synced to the click.
 */

const PRESETS: Record<string, { preset: MetronomePreset; presetLine: string; timer?: boolean }> = {
  "/metronome-for-piano/": {
    preset: { bpm: 72, beatsPerBar: 4, denominator: 4, subdivision: "eighth" },
    presetLine:
      "Piano preset loaded: 72 BPM · 4/4 · eighth-note subdivision · accent on beat 1. Change any of it in the tool — the preset is a starting point, not a lock.",
  },
  "/metronome-for-guitar/": {
    preset: {
      bpm: 90,
      beatsPerBar: 4,
      denominator: 4,
      subdivision: "eighth",
      beatStates: ["accent", "normal", "accent", "normal"],
    },
    presetLine:
      "Guitar preset loaded: 90 BPM · 4/4 · eighth-note subdivision · accents on beats 1 and 3, where the down-strums land. Change any of it in the tool.",
  },
  "/metronome-timer/": {
    preset: { bpm: 80, beatsPerBar: 4, denominator: 4, subdivision: "none" },
    presetLine:
      "Timer preset loaded: 80 BPM · 4/4 · accent on beat 1, with a 5-minute countdown above the click. Set your tempo and length, then press Start on the metronome.",
    timer: true,
  },
  "/visual-metronome/": {
    preset: { bpm: 80, beatsPerBar: 4, denominator: 4, subdivision: "none", visual: true },
    presetLine:
      "Visual preset loaded: 80 BPM · 4/4 · silent flashing beat lamps, enlarged, accent on beat 1. Press Start and watch the lamps — untick Silent lights under More options for the click as well.",
  },
  "/metronome-with-subdivisions/": {
    preset: { bpm: 60, beatsPerBar: 4, denominator: 4, subdivision: "sixteenth" },
    presetLine:
      "Subdivision preset loaded: 60 BPM · 4/4 · sixteenth-note clicks (4 per beat) · accent on beat 1. Switch to eighths, triplets or swing in the subdivision selector.",
  },
};

export default function InstrumentMetronomePage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const page = content as unknown as LocalContent;
  const ui = uiStringsFor((config as unknown as { language?: string }).language ?? "en");
  const entry = PRESETS[route?.path ?? ""] ?? PRESETS["/metronome-for-piano/"];

  return (
    <>
      <SkipLink />
      <SiteHeader config={config} route={route?.path ?? "/"} />
      <main id="main">
        <article className="page-article">
          <section className="section section--lead section--lead--split">
            <div className="container">
              <div className="section__copy">
                <h1 className="section__title">{page.h1}</h1>
                {page.heroText ? (
                  <p className="section__lede prose"><InlineText text={page.heroText} /></p>
                ) : null}
                <CtaRow ctas={page.ctas} />
              </div>
            </div>
          </section>

          <section className="tool-section" id="metronome-tool">
            <div className="tool-section__inner">
              <p className="field__hint" data-preset-line style={{ marginBottom: "var(--space-3)" }}>
                {entry.presetLine}
              </p>
              {entry.timer ? <PracticeTimer initialBpm={entry.preset.bpm ?? 80} /> : null}
              <MetronomeTool ui={ui} preset={entry.preset} />
            </div>
          </section>

          {(page.sections ?? []).map((section) => (
            <SectionView key={section.id ?? section.title} section={section} />
          ))}

          <FaqView faq={page.faq} />

          {page.closing ? (
            <section className="section closing">
              <div className="container">
                <p className="closing__line"><InlineText text={page.closing.line} /></p>
                <a className="btn btn--primary" href="#metronome-instrument">
                  {page.closing.action}
                </a>
              </div>
            </section>
          ) : null}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
