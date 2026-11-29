import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader, SkipLink } from "../site/SiteChrome";
import ContactForm from "./contact/ContactForm";
import { InlineText, FaqView, SectionView, type LocalContent } from "./blocks";

export default function ContactPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const page = content as unknown as LocalContent;
  const address = (config as unknown as { contactEmail?: string }).contactEmail ?? "hello@metronome.example";

  return (
    <>
      <SkipLink />
      <SiteHeader config={config} route={route?.path ?? "/contact/"} />
      <main id="main">
        <article className="page-article">
        <section className="section section--lead">
          <div className="container">
            <h1 className="section__title">{page.h1}</h1>
            <p className="section__lede prose"><InlineText text={page.heroText} /></p>
            <p className="contact__address">
              <span className="field__label">Email</span>
              <a href={`mailto:${address}`}>{address}</a>
            </p>
          </div>
        </section>

        <section className="section" id="send">
          <div className="container">
            <h2 className="section__title">Send us a note</h2>
            <p className="section__lede prose">
              The form below posts to this site&apos;s own server and the message is stored there, so it reaches
              the same inbox as an email.
            </p>
            <ContactForm label="Your message" />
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
