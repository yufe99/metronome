"use client";

import { useEffect } from "react";
import { isPreviewDeployment, siteConfig } from "../lib/site-config";
import { track } from "../lib/shipsite-events";

/** Appends one script tag to <head>; src is always one of the analytics
 *  vendors' own addresses, never anything else. */
function appendScript(src: string, attrs: Record<string, string> = {}): void {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  for (const [key, value] of Object.entries(attrs)) script.setAttribute(key, value);
  document.head.appendChild(script);
}

/** The owner's analytics tags, installed by the layout on the production
 *  build only (a preview renders nothing). Every tag is read from
 *  siteConfig.analyticsTags, so a later id change needs no code change;
 *  each one loads only when its key is there. The vendor bootstraps are
 *  written as ordinary code in this effect, never as script text. */
export default function SiteAnalytics() {
  useEffect(() => {
    // page_view is reported on every page view, preview and production alike.
    track("page_view", { entrance: visitEntrance() });

    // The owner's tags load on the production build only.
    if (isPreviewDeployment()) return;
    const tags = siteConfig.analyticsTags;
    if (!tags) return;

    // GA4
    if (tags.ga4) {
      const ga4 = tags.ga4;
      const w = window as unknown as {
        dataLayer?: unknown[];
        gtag?: (...args: unknown[]) => void;
      };
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () {
        (w.dataLayer as unknown[]).push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
    }

    // Clarity
    if (tags.clarity) {
      const w = window as unknown as {
        clarity?: { q?: unknown[] } & ((...args: unknown[]) => void);
      };
      w.clarity = w.clarity ?? function () {
        (w.clarity!.q = w.clarity!.q || []).push(arguments);
      };
      appendScript(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }

    // Google Tag Manager
    if (tags.gtm) {
      const w = window as unknown as { dataLayer?: unknown[] };
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }

    // Cloudflare Web Analytics
    if (tags.cloudflare) {
      appendScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    // Plausible
    if (tags.plausible?.src) {
      appendScript(tags.plausible.src, {
        "data-domain": tags.plausible.domain ?? "",
      });
    }
  }, []);

  return null;
}

/** True when this page view opens a visit: the referrer is empty or another
 *  host, and the page was not a reload. */
function visitEntrance(): boolean {
  const navEntry = performance.getEntriesByType("navigation")[0] as
    | PerformanceNavigationTiming
    | undefined;
  const referrer = document.referrer;
  const sameHost = referrer
    ? new URL(referrer, window.location.href).origin === window.location.origin
    : false;
  return !sameHost && navEntry?.type !== "reload";
}
