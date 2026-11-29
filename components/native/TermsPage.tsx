import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import LegalDoc from "./legal/LegalDoc";

/**
 * The terms of use: the same reading shape as the other policy pages, with
 * its own closing note that points a billing question at the page that
 * answers it.
 */
export default function TermsPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  return (
    <LegalDoc
      route={route}
      content={content}
      config={config}
      closing={
        <>
          <p>
            A question about these terms belongs in the form on the{" "}
            <a href="/contact/">contact page</a>. A question about a payment you made is
            answered fastest on the <a href="/refund-policy/">refund and cancellation</a>{" "}
            page, and what each plan includes is on the <a href="/pricing/">pricing</a>{" "}
            page.
          </p>
        </>
      }
    />
  );
}
