import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader, SkipLink } from "../site/SiteChrome";
import { InlineText, CtaRow, FaqView, SectionView, type LocalContent } from "./blocks";

/**
 * The accuracy guide. It is a content page in the same family as
 * /tap-tempo/: the shared header and footer, the lead section with the
 * page's own words, then the sections and questions the copy wrote. No tool
 * lives here, so nothing else is added.
 */
export default function MethodologyPage({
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
      <SiteHeader config={config} route={route?.path ?? "/methodology/"} />
      <main id="main">
        <article className="page-article">
          <section className="section section--lead section--lead--split">
            <div className="container">
              <h1 className="section__title">{page.h1}</h1>
              <p className="section__lede prose"><InlineText text={page.heroText} /></p>
              <CtaRow ctas={page.ctas} primaryClass="btn btn--primary" quietClass="btn btn--quiet" />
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
