import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { PLAN_TIERS } from "../../lib/metronome/plans";
import { SiteFooter, SiteHeader, SkipLink } from "../site/SiteChrome";
import { InlineText, CtaRow, SectionView } from "./blocks";
import PricingPlans from "./pricing/PricingPlans";

type LocalSection = {
  id?: string;
  title?: string;
  body?: string;
  items?: { title?: string; body?: string }[];
  steps?: { title?: string; body?: string }[];
  table?: {
    caption?: string;
    columns?: string[];
    rows?: { cells?: string[]; observedAt?: string; sourceUrl?: string }[];
  };
};

type LocalCta = {
  label: string;
  href: string;
  primary?: boolean;
  action?: string;
  product?: string;
};

/** The line that says who a paid plan is for, taken from the approved copy. */
function forLine(
  section: LocalSection | undefined,
  planName: string,
): string | undefined {
  const item = section?.items?.find((entry) =>
    (entry.title ?? "").toLowerCase().startsWith(planName.toLowerCase()),
  );
  if (!item?.title) return undefined;
  const parts = item.title.split("—");
  return parts.length > 1 ? parts.slice(1).join("—").trim() : item.title.trim();
}

export default function PricingPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const strings = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as LocalSection[];
  const plansSection = sections.find((section) => section.id === "plans");

  const labels = {
    free: strings["pricing.ctaFree"] ?? "Open the free metronome",
    practice: strings["pricing.ctaPractice"] ?? "Practice — coming soon",
    studio: strings["pricing.ctaStudio"] ?? "Studio — coming soon",
    note:
      strings["pricing.note"] ??
      "Paid plans are coming soon and not yet on sale. Planned monthly and yearly prices are on the cards above; there is currently no sign-in and no checkout.",
    refund:
      strings["pricing.refundLine"] ??
      "When plans open, cancellation and refunds will follow the refund policy page.",
    resultsLine:
      strings["pricing.resultsLine"] ??
      "Real results in the last 7 days: {n} metronome runs ended with a click.",
  };

  const ctas: LocalCta[] = (content.ctas ?? []).map((cta) => {
    if (cta.product === "practice" || cta.product === "studio") {
      return {
        label: cta.product === "studio" ? labels.studio : labels.practice,
        href: "#plans",
        primary: cta.product === "practice",
      };
    }
    return { label: labels.free, href: "/", primary: false };
  });

  return (
    <>
      <SkipLink />
      <SiteHeader config={config} route={route.path} />
      <main id="main">
        <section className="section band">
          <div className="container">
            <h1>{content.h1}</h1>
            <p className="lead"><InlineText text={content.heroText} /></p>
            <CtaRow ctas={ctas} />
          </div>
        </section>

        <section className="section section--surface" id="plans">
          <div className="container">
            <h2>{plansSection?.title}</h2>
            {plansSection?.body ? <p className="lead"><InlineText text={plansSection.body} /></p> : null}
            <PricingPlans
              tiers={PLAN_TIERS}
              labels={labels}
              forLines={{
                practice: forLine(plansSection, "Practice"),
                studio: forLine(plansSection, "Studio"),
              }}
            />
          </div>
        </section>

        {sections.map((section) => {
          if (section.id === "plans") return null;
          if (section.id === "faq") {
            return (
              <section className="section section--surface" id="faq" key="faq">
                <div className="container">
                  {section.title ? <h2>{section.title}</h2> : null}
                  {section.body ? <p className="lead"><InlineText text={section.body} /></p> : null}
                  <div className="faq">
                    {(content.faq ?? []).map((item) => (
                      <div className="faq__item" key={item.question}>
                        <h3 className="faq__q">{item.question}</h3>
                        <p className="faq__a"><InlineText text={item.answer} /></p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            );
          }
          return <SectionView key={section.id ?? section.title} section={section} />;
        })}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
