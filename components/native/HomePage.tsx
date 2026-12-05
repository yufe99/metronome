import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { SiteFooter, SiteHeader, SkipLink } from "../site/SiteChrome";
import MetronomeTool from "./metronome/MetronomeTool";
import WaitlistPrompt from "./WaitlistPrompt";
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
  const waitlist = (
    page as unknown as {
      waitlistPrompt?: { title: string; body: string; cta: string; href: string };
    }
  ).waitlistPrompt;

  return (
    <>
      <SkipLink />
      <SiteHeader config={config} route={route?.path ?? "/"} />
      <main id="main">
        <section className="band">
          <div className="container band__grid">
            <div>
              <h1 className="band__title">{page.h1}</h1>
              <CtaRow ctas={page.ctas} />
            </div>
            <p className="band__lede"><InlineText text={page.heroText} /></p>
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

        {waitlist ? (
          <div className="container" style={{ paddingTop: "24px", paddingBottom: "8px" }}>
            <WaitlistPrompt
              title={waitlist.title}
              body={waitlist.body}
              cta={waitlist.cta}
              href={waitlist.href}
            />
          </div>
        ) : null}

        {(page.sections ?? []).map((section) => (
          <SectionView key={section.id ?? section.title} section={section} />
        ))}

        <FaqView faq={page.faq} />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
