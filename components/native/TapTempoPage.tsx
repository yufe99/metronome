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
            <CtaRow ctas={page.ctas} primaryClass="btn btn--primary" quietClass="btn btn--quiet" />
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

        <FaqView faq={page.faq} />
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
