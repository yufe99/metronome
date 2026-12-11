"use client";

import { useEffect, useState } from "react";
import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { SiteFooter, SiteHeader, SkipLink } from "../site/SiteChrome";
import MetronomeTool from "./metronome/MetronomeTool";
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
  const ui = uiStringsFor((config as unknown as { language?: string }).language ?? "en");

  // The tempo the visitor taps, so "Open the metronome at this tempo" hands
  // the metronome the number they just tapped instead of the default.
  const [bpm, setBpm] = useState(120);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<number>).detail;
      if (typeof detail === "number" && Number.isFinite(detail)) setBpm(detail);
    };
    window.addEventListener("metronome:bpm", handler);
    return () => window.removeEventListener("metronome:bpm", handler);
  }, []);

  const ctas = (page.ctas ?? []).map((cta) =>
    cta.href === "/" ? { ...cta, href: `/?bpm=${bpm}` } : cta,
  );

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

        <section className="tool-section" id="tool">
          <div className="tool-section__inner">
            <MetronomeTool ui={ui} tapFocus />
          </div>
        </section>

        {(page.sections ?? []).map((section) => (
          <SectionView key={section.id ?? section.title} section={section} />
        ))}

        <section className="section" id="related-reading">
          <div className="container">
            <p className="section__lede prose">
              This page reads your pulse; the{" "}
              <a href="/methodology/">metronome accuracy guide</a> covers the other side
              of the question: how steady the click itself is, and how to check it
              against a reference.
            </p>
          </div>
        </section>

        <FaqView faq={page.faq} />

        {page.closing ? (
          <section className="closing">
            <div className="container">
              <p className="closing__line"><InlineText text={page.closing.line} /></p>
              <a className="btn btn--primary" href="#metronome-instrument">{page.closing.action}</a>
            </div>
          </section>
        ) : null}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
