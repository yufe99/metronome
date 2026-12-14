"use client";

import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader, SkipLink } from "../site/SiteChrome";
import { InlineText, CtaRow, FaqView, SectionView, type LocalContent } from "./blocks";

export default function TapTempoPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const page = content as unknown as LocalContent;
  const ctas = page.ctas ?? [];

  return (
    <>
      <SkipLink />
      <SiteHeader config={config} route={route?.path ?? "/tap-tempo/"} />
      <main id="main">
        <article className="page-article">
        <section className="section section--lead section--lead--split">
          <div className="container">
            <h1 className="section__title">{page.h1}</h1>
            <p className="section__lede prose"><InlineText text={page.heroText} /></p>
            <CtaRow ctas={ctas} primaryClass="btn btn--primary" quietClass="btn btn--quiet" />
          </div>
        </section>

        {(page.sections ?? []).map((section) => (
          <SectionView key={section.id ?? section.title} section={section} />
        ))}

        <section className="section" id="related-reading">
          <div className="container">
            <p className="section__lede prose">
              This page reads your pulse;{" "}
              <a href="/practice-with-a-metronome/">the full guide to practising
              with a metronome</a> takes the reading from the first click to a
              hard passage, and{" "}
              <a href="/bpm-to-ms/">the BPM to MS converter</a> turns that tempo
              into how long each beat lasts in milliseconds, and{" "}
              <a href="/time-signatures/">the time signatures page</a> shows how
              the meter counts once the tempo is set.
            </p>
          </div>
        </section>

        <FaqView faq={page.faq} />

        {page.closing ? (
          <section className="section closing">
            <div className="container">
              <p className="closing__line"><InlineText text={page.closing.line} /></p>
              <a className="btn btn--primary" href="/#metronome-tool">{page.closing.action}</a>
            </div>
          </section>
        ) : null}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
