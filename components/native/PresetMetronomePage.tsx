import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { SiteFooter, SiteHeader, SkipLink } from "../site/SiteChrome";
import MetronomeTool from "./metronome/MetronomeTool";
import { InlineText, CtaRow, FaqView, SectionView, type LocalContent } from "./blocks";

/**
 * The fixed-tempo landing pages (/120-bpm-metronome/, /60-bpm-metronome/):
 * the same metronome engine as the home page, opened preset to the tempo in
 * the route path, tool on the first screen, guidance below it. The preset is
 * a starting point, not a lock — every control stays adjustable, and a
 * shared link's URL parameters still win over the preset.
 */
export default function PresetMetronomePage({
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
  const bpmMatch = /^\/(\d+)-bpm-metronome\/?$/.exec(route?.path ?? "");
  const bpm = bpmMatch ? Number(bpmMatch[1]) : 120;
  const beatMs = Math.round(60000 / bpm);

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
                {bpm} BPM preset loaded: {bpm} BPM · 4/4 · accent on beat 1. Press
                Start to hear the click — change any of it in the tool, the preset
                is a starting point, not a lock.
              </p>
              <MetronomeTool ui={ui} preset={{ bpm, beatsPerBar: 4, denominator: 4, subdivision: "none" }} />
            </div>
          </section>

          {(page.sections ?? []).map((section) => (
            <SectionView key={section.id ?? section.title} section={section} />
          ))}

          <FaqView faq={page.faq} />

          <section className="section" id="related-reading">
            <div className="container">
              <p className="section__lede prose">
                At {bpm} BPM each beat lasts {beatMs} ms;{" "}
                <a href="/bpm-to-ms/">the BPM to MS converter</a> shows the
                millisecond length of every beat and its dotted and triplet
                values, so you can hear what the click is doing to the clock.
              </p>
            </div>
          </section>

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
