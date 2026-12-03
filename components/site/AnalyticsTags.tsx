"use client";

import { useEffect } from "react";

import { siteConfig } from "../../lib/site-config";

/**
 * The measurement tags the owner's settings hold, read from the site's own
 * config so a later change of an id needs no code change.
 */
type AnalyticsTagsConfig = {
  ga4?: string;
  clarity?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string };
};

type GtagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

type ClarityWindow = Window & {
  clarity?: { q?: unknown[]; (...args: unknown[]): void };
};

function loadScript(src: string, prepare?: (element: HTMLScriptElement) => void): void {
  const element = document.createElement("script");
  element.src = src;
  element.async = true;
  prepare?.(element);
  document.head.appendChild(element);
}

export function AnalyticsTags(): null {
  useEffect(() => {
    // The preview must not report into the owner's production numbers.
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;

    const tags = (siteConfig as { analyticsTags?: AnalyticsTagsConfig }).analyticsTags;
    if (!tags) return;

    if (tags.ga4) {
      const view = window as GtagWindow;
      view.dataLayer = view.dataLayer || [];
      const gtag = (...args: unknown[]) => {
        view.dataLayer?.push(args);
      };
      view.gtag = gtag;
      gtag("js", new Date());
      gtag("config", tags.ga4);
      loadScript(`https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`);
    }

    if (tags.clarity) {
      const view = window as ClarityWindow;
      const clarity = function (...args: unknown[]) {
        const holder = view.clarity as { q?: unknown[] } | undefined;
        if (holder) holder.q = holder.q || [];
        holder?.q?.push(args);
      };
      view.clarity = clarity;
      loadScript(`https://www.clarity.ms/tag/${tags.clarity}`);
    }

    if (tags.cloudflare) {
      loadScript("https://static.cloudflareinsights.com/beacon.min.js", (element) => {
        element.setAttribute("data-cf-beacon", JSON.stringify({ token: tags.cloudflare }));
      });
    }

    if (tags.plausible?.src) {
      loadScript(tags.plausible.src, (element) => {
        if (tags.plausible?.domain) element.setAttribute("data-domain", tags.plausible.domain);
      });
    }
  }, []);

  return null;
}

export default AnalyticsTags;
