"use client";

import { useEffect } from "react";
import { siteConfig, type SiteConfig } from "../../lib/site-config";
import { reportPageView, track } from "../../lib/analytics";

// The site's own analytics: the platforms it loads (lib/site-config.json,
// analyticsTags) and the page view it reports. The platform scripts are
// appended to the page in the browser, never in the markup, and only in a
// production build: the preview and the local build keep no analytics script
// at all. The site's own events always go to its own Worker route.
export default function AnalyticsTags({ config }: { config?: SiteConfig }) {
  const tags = (config ?? siteConfig) as unknown as {
    analyticsTags?: {
      plausible?: { src?: string; domain?: string };
      cloudflare?: string;
    };
  };

  useEffect(() => {
    reportPageView();
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const ids = tags.analyticsTags;
    if (!ids) return;

    const plausible = ids.plausible;
    if (plausible?.src && plausible.domain && !document.querySelector(`script[src="${plausible.src}"]`)) {
      const script = document.createElement("script");
      script.defer = true;
      script.src = plausible.src;
      script.setAttribute("data-domain", plausible.domain);
      document.head.appendChild(script);
    }

    const token = ids.cloudflare;
    if (token && !document.querySelector("script[data-cf-beacon]")) {
      const script = document.createElement("script");
      script.defer = true;
      script.src = "https://static.cloudflareinsights.com/beacon.min.js";
      script.setAttribute("data-cf-beacon", token);
      document.head.appendChild(script);
    }
  }, [tags]);

  return null;
}
