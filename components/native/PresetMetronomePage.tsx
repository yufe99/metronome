import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { SiteFooter, SiteHeader, SkipLink } from "../site/SiteChrome";
import MetronomeTool from "./metronome/MetronomeTool";
import { InlineText, CtaRow, FaqView, SectionView, type LocalContent } from "./blocks";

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
              <MetronomeTool ui={ui} />
            </div>
          </section>

          {(page.sections ?? []).map((section) => (
            <SectionView key={section.id ?? section.title} section={section} />
          ))}

          <FaqView faq={page.faq} />

          <section className="section" id="related-reading">
            <div className="container">
              <p className="section__lede prose">
                At 120 BPM each beat lasts 500 ms;{" "}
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
