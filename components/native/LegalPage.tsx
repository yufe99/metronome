import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader, SkipLink } from "../site/SiteChrome";
import { FaqView, SectionView, type LocalContent } from "./blocks";

export default function LegalPage({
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
        <section className="section section--lead">
          <div className="container">
            <h1 className="section__title">{page.h1}</h1>
            <p className="section__lede prose">{page.heroText}</p>
          </div>
        </section>

        <div className="container">
          {(page.sections ?? []).map((section) => (
            <SectionView key={section.id ?? section.title} section={section} />
          ))}
        </div>

        <FaqView faq={page.faq} />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
