// The site's own analytics: aggregate counting, no cookie, no identifier, no
// device storage. Every event goes to the site's own Worker route
// POST /api/_site/events, which keeps it in the site's own database.
//
// The names are the plan's (prd.md, section 5): task_start when the visitor
// starts the metronome click or the tap tempo, task_complete when a reading
// or a settled tempo is produced, export when a result is handed over (copy
// share link), page_view for every page view. No practice parameter ever
// goes into an event: the privacy rule is that no input content leaves the
// visitor's device, and the site's measurement mode is "aggregate".

export type SiteEventName =
  | "page_view"
  | "task_start"
  | "task_complete"
  | "export"
  | "task_error"
  | "paywall_shown"
  | "cta_click"
  | "lead";

export type SiteEventProps = Record<string, string | number | boolean | null>;

// The attempt id lives in memory only: it ties one attempt's events together
// and is never stored on the device.
let attemptCounter = 0;
let attemptId = "";

function currentAttemptId(): string {
  if (!attemptId) {
    attemptCounter += 1;
    attemptId = `a${Date.now().toString(36)}${attemptCounter}`;
  }
  return attemptId;
}

// A new attempt (the visitor presses Start again) gets its own id.
export function beginAttempt(): string {
  attemptCounter += 1;
  attemptId = `a${Date.now().toString(36)}${attemptCounter}`;
  return attemptId;
}

function currentPath(): string {
  if (typeof window === "undefined") return "/";
  return window.location.pathname || "/";
}

type SiteWindow = Window & {
  __shipsiteEvents?: { name: string; path: string; at: string; props: SiteEventProps }[];
  dataLayer?: Record<string, unknown>[];
  plausible?: (name: string, options?: { props?: Record<string, unknown> }) => void;
};

// The data layer the owner reads: a copy of every event the page reported.
function dataLayer(): { name: string; path: string; at: string; props: SiteEventProps }[] {
  const w = window as SiteWindow;
  if (!Array.isArray(w.__shipsiteEvents)) w.__shipsiteEvents = [];
  return w.__shipsiteEvents;
}

// Every event is reported the same way: into the page's own data layer, to
// the analytics platform the site loads (when it is loaded), and to the
// site's own Worker route, which keeps the aggregate count.
export function track(name: SiteEventName, props: SiteEventProps = {}) {
  if (typeof window === "undefined") return;
  const path = currentPath();
  const fullProps = { ...props, attempt_id: currentAttemptId() };
  const at = new Date().toISOString();
  try {
    dataLayer().push({ name, path, at, props: fullProps });
  } catch {
    // A data layer that cannot be written never breaks the tool.
  }
  try {
    const w = window as SiteWindow;
    if (Array.isArray(w.dataLayer)) {
      w.dataLayer.push({ event: name, path, ...fullProps });
    }
  } catch {
    // The same here.
  }
  try {
    const w = window as SiteWindow;
    if (typeof w.plausible === "function") {
      w.plausible(name, { props: fullProps as unknown as Record<string, unknown> });
    }
  } catch {
    // An analytics platform that is missing never breaks the tool.
  }
  const body = JSON.stringify({ name, path, props: fullProps, sid: "" });
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/_site/events", blob)) return;
    }
    void fetch("/api/_site/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    })
      .then((response) => response.body?.cancel())
      .catch(() => undefined);
  } catch {
    // Analytics never breaks the tool.
  }
}

// Every page view is reported the same way. An entrance is a page that opened
// a visit: an empty or foreign referrer, and not a reload.
export function reportPageView() {
  if (typeof window === "undefined") return;
  let entrance = true;
  try {
    const nav = performance.getEntriesByType("navigation")[0] as
      | (PerformanceNavigationTiming & { type?: string })
      | undefined;
    if (nav?.type === "reload") entrance = false;
    const referrer = document.referrer;
    if (referrer) {
      try {
        if (new URL(referrer).host === window.location.host) entrance = false;
      } catch {
        entrance = false;
      }
    }
  } catch {
    entrance = true;
  }
  track("page_view", { entrance });
}
