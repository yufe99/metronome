import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import LegalDoc from "./legal/LegalDoc";

/**
 * The cookies and local storage page. It ends by saying the practical thing
 * a visitor can do with it: clear it, and the metronome still runs.
 */
export default function CookiesPage({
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
            Nothing here is an advertising or analytics cookie, and clearing what this
            site stores never breaks the metronome: your tempo, your sound settings and
            your theme are read again from the page and the click keeps playing. The
            wider explanation of what this site keeps is on the{" "}
            <a href="/privacy/">privacy policy</a> page, and a question can go to the{" "}
            <a href="/contact/">contact page</a>.
          </p>
        </>
      }
    />
  );
}
