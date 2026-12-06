// The site's one measurement helper.
//
// Every event the site reports goes through `track()`: the same call on every
// page, no third-party script added, and the event goes to the site's own
// Worker route (POST /api/_site/events) as well as to any analytics tag the
// page already loaded. Nothing about the visitor is kept in the browser:
// aggregate mode only, no visitor id and no cross-visit identifier.

export type TrackProps = Record<string, string | number | boolean>;

declare global {
  interface Window {
    __shipsiteEvents?: { name: string; path: string; props: TrackProps }[];
    plausible?: (name: string, options?: { props?: TrackProps }) => void;
    gtag?: (command: string, event: string, params?: Record<string, unknown>) => void;
    clarity?: (command: string, name: string, value?: string) => void;
  }
}

const EVENT_URL = "/api/_site/events";

/* One page load, one attempt. The identifier lives in memory only: no cookie,
   no sessionStorage, no localStorage, nothing that follows the visitor. */
let currentAttempt = "";
let startCount = 0;

function makeAttemptId(): string {
  try {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    return "att_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return "att_" + Math.random().toString(16).slice(2, 18);
  }
}

/** The task events carry their attempt, so a dashboard groups start to
    result by attempt and never by press. */
function withAttempt(name: string, props: TrackProps): TrackProps {
  if (name === "task_start") {
    currentAttempt = makeAttemptId();
    startCount += 1;
    return startCount > 1
      ? { ...props, attempt_id: currentAttempt, retry: true }
      : { ...props, attempt_id: currentAttempt };
  }
  if (name === "task_complete" || name === "task_error") {
    return currentAttempt ? { ...props, attempt_id: currentAttempt } : props;
  }
  return props;
}

function currentPath(): string {
  if (typeof window === "undefined") return "/";
  return `${window.location.pathname}${window.location.search}`;
}

/**
 * Reports one measurement event. The call never throws and never blocks the
 * page: if the Worker is unreachable the event is simply lost.
 */
export function track(name: string, props: TrackProps = {}): void {
  if (typeof window === "undefined") return;
  const path = currentPath();
  const measured = withAttempt(name, props);

  try {
    window.__shipsiteEvents = window.__shipsiteEvents || [];
    window.__shipsiteEvents.push({ name, path, props: measured });
  } catch {
    /* Private mode: the in-page buffer is simply skipped. */
  }

  try {
    window.plausible?.(name, { props: measured });
  } catch {
    /* The tag is not loaded. */
  }
  try {
    window.gtag?.("event", name, measured);
  } catch {
    /* The tag is not loaded. */
  }
  try {
    window.clarity?.("set", "funnel_step", name);
  } catch {
    /* The tag is not loaded. */
  }

  const body = JSON.stringify({ name, path, props: measured });
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon(EVENT_URL, new Blob([body], { type: "application/json" }));
    } else {
      void fetch(EVENT_URL, {
        method: "POST",
        body,
        headers: { "content-type": "application/json" },
        keepalive: true,
      }).catch(() => undefined);
    }
  } catch {
    /* The browser refused the request: the event is lost, the page is not. */
  }
}

/** True on the first page of a visit, not on a reload or an internal move. */
export function isEntrance(): boolean {
  if (typeof window === "undefined") return false;
  if (window.performance?.navigation?.type === 1) return false;
  const referrer = document.referrer;
  if (!referrer) return true;
  try {
    return new URL(referrer).host !== window.location.host;
  } catch {
    return true;
  }
}

/** Reports that a page was opened. */
export function reportPageView(): void {
  track("page_view");
}
