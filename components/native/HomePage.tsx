import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { SiteFooter, SiteHeader, SkipLink } from "../site/SiteChrome";
import MetronomeTool from "./metronome/MetronomeTool";
import SocialProof from "./SocialProof";
import EmailCapture from "./EmailCapture";
import { InlineText, CtaRow, FaqView, SectionView, type LocalContent } from "./blocks";

export default function HomePage({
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
        <section className="band">
          <div className="container band__grid">
            <div>
              <h1 className="band__title">{page.h1}</h1>
              <p className="band__lede"><InlineText text={page.heroText} /></p>
              <CtaRow ctas={page.ctas} />
              <ul className="band__meta">
                <li>Runs entirely in your browser</li>
                <li>No sign-up for the free metronome</li>
                <li>No ads</li>
              </ul>
            </div>
            <img
              className="band__photo"
              src="/images/metronome-hero.png"
              alt="A hand resting on the tempo slider of a mechanical metronome."
              width={940}
              height={650}
            />
          </div>
        </section>

        <section className="tool-section" id="metronome-tool">
          <div className="tool-section__inner">
            <MetronomeTool ui={ui} />
          </div>
        </section>

        <SocialProof />

        <EmailCapture />

        {(page.sections ?? []).map((section) => (
          <SectionView key={section.id ?? section.title} section={section} />
        ))}

        <FaqView faq={page.faq} />

        {page.closing ? (
          <section className="section closing">
            <div className="container">
              <p className="closing__line"><InlineText text={page.closing.line} /></p>
              <a className="btn btn--primary" href="#metronome-instrument">{page.closing.action}</a>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
