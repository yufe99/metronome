import type { ReactNode } from "react";
import type { Route, SiteConfig } from "../../../lib/site-config";
import type { PageContent } from "../../../lib/content";
import { SiteFooter, SiteHeader, SkipLink } from "../../site/SiteChrome";
import { CtaRow, FaqView, SectionView, type LocalContent } from "../blocks";

/**
 * The four policy pages share one reading shape: a plain band with the
 * document's name, the document itself in a reading column, and a closing
 * line that says where a question goes. Each policy page brings its own
 * lead and its own closing note.
 */
export default function LegalDoc({
  route,
  content,
  config,
  closing,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
  closing: ReactNode;
}) {
  const page = content as unknown as LocalContent;

  return (
    <>
      <SkipLink />
      <SiteHeader config={config} route={route?.path ?? "/"} />
      <main id="main">
        <section className="section section--lead">
          <div className="container">
            <h1 className="section__title">{page.h1}</h1>
            <p className="section__lede prose">{page.heroText}</p>
            <CtaRow ctas={page.ctas} primaryClass="btn btn--primary" quietClass="btn btn--quiet" />
          </div>
        </section>

        <article className="container">
          {(page.sections ?? []).map((section) => (
            <SectionView key={section.id ?? section.title} section={section} />
          ))}
        </article>

        <FaqView faq={page.faq} />

        <section className="section section--surface">
          <div className="container prose">{closing}</div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
