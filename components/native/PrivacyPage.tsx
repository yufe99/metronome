import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import LegalDoc from "./legal/LegalDoc";

/**
 * The privacy policy. The document is the page: one reading column, the
 * policy's own sections in order, and a closing line that says what to do
 * with a question or a request.
 */
export default function PrivacyPage({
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
            The list of what this site stores in your own browser is on the{" "}
            <a href="/cookies/">cookies and local storage</a> page. If you want a copy of
            the data this site holds about you, or you want it deleted, use the form on
            the <a href="/contact/">contact page</a> and we will act on it.
          </p>
        </>
      }
    />
  );
}
