import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader, SkipLink } from "../site/SiteChrome";
import { InlineText, CtaRow, FaqView, SectionView, type LocalContent } from "./blocks";

/**
 * The shared content page for the guide family (/time-signatures/,
 * /subdivisions/, /practice-with-a-metronome/). Same shell as
 * /methodology/: the shared header and footer, the lead with the page's own
 * words, then the sections and questions the copy wrote. No tool lives here,
 * so every page links to the tool on the home page instead of repeating it.
 */
export default function GuidePage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const page = content as unknown as LocalContent;

  return (
    <>
      <SkipLink />
      <SiteHeader config={config} route={route?.path ?? "/"} />
      <main id="main">
        <article className="page-article">
          <section className="section section--lead section--lead--split">
            <div className="container">
              <h1 className="section__title">{page.h1}</h1>
              <p className="section__lede prose">
                <InlineText text={page.heroText} />
              </p>
              <CtaRow ctas={page.ctas} primaryClass="btn btn--primary" quietClass="btn btn--quiet" />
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
                <a className="btn btn--primary" href="/#metronome-tool">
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
