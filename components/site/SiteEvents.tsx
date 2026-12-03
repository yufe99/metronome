"use client";

import { useEffect } from "react";

import { reportEvent } from "../../lib/events";

/**
 * The site's own event record on every page: one page_view per page view and
 * the visit's first_click, reported at the moment they happen (never on a
 * timer and never for a page load that never happened).
 */
export function SiteEvents(): null {
  useEffect(() => {
    let entrance = false;
    try {
      const referrer = document.referrer || "";
      const sameHost = referrer ? new URL(referrer).host === window.location.host : false;
      const navigation = performance.getEntriesByType("navigation")[0] as
        | { type?: string }
        | undefined;
      entrance = !sameHost && navigation?.type !== "reload";
    } catch {
      entrance = false;
    }
    reportEvent("page_view", entrance ? { entrance: true } : {});

    const onFirstClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const control = target.closest("button, a, [role='button']");
      if (!control) return;
      reportEvent("first_click", {
        control: control.getAttribute("data-shipsite-action") || control.textContent?.trim().slice(0, 40) || "control",
      });
      window.removeEventListener("click", onFirstClick, true);
    };
    window.addEventListener("click", onFirstClick, true);
    return () => window.removeEventListener("click", onFirstClick, true);
  }, []);

  return null;
}

export default SiteEvents;
