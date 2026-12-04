import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import LegalDoc from "./legal/LegalDoc";

/**
 * The refund and cancellation policy. It is the page a buyer arrives at
 * after paying, so its closing note names the plan prices and the way to
 * reach a person.
 */
export default function RefundPolicyPage({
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
            What each plan costs and what it includes is on the{" "}
            <a href="/pricing/">pricing page</a>. Refunds go back to the card you paid
            with, usually within five working days. If your plan is not what you
            expected, write to us through the <a href="/contact/">contact page</a> and
            say which plan and which payment you mean.
          </p>
          <p>
            Related reading: <a href="/methodology/">how accurate this metronome is and how to check it</a>{" "}
            explains what drift, jitter and output latency mean on the page you are
            about to use.
          </p>
        </>
      }
    />
  );
}
