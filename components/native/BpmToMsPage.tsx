import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader, SkipLink } from "../site/SiteChrome";
import { InlineText, CtaRow, FaqView, SectionView, type LocalContent } from "./blocks";
import BpmToMsConverter from "./metronome/BpmToMsConverter";

/**
 * The BPM to MS guide. It is a content page in the same family as
 * /methodology/: the shared header and footer, the lead section with the
 * page's own words, then the sections and questions the copy wrote. The
 * conversion is arithmetic the copy spells out, so no tool lives here; the
 * page hands the reader to the metronome on the home page instead.
 */
export default function BpmToMsPage({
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
      <SiteHeader config={config} route={route?.path ?? "/bpm-to-ms/"} />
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

          {/* The converter the copy's "converter" section describes: the site's
              own engine given this page's input and result, in the tool's
              readout. */}
          <section className="section" id="converter-tool">
            <div className="container">
              <BpmToMsConverter />
            </div>
          </section>

          <FaqView faq={page.faq} />
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
