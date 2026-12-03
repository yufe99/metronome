/**
 * The site's own event record. Every event the site reports goes through this
 * one helper, at the moment the action happens:
 *  1. it is pushed to window.__shipsiteEvents (preview and production);
 *  2. it is handed to every analytics platform the page loads (production);
 *  3. it is POSTed to the site's own Worker, which stores it in the D1 bound
 *     as DB, table shipsite_events.
 */
import { siteConfig } from "./site-config";

export type SiteEventName =
  | "page_view"
  | "task_start"
  | "task_complete"
  | "task_error"
  | "tool_job"
  | "export"
  | "checkout"
  | "purchase"
  | "first_click"
  | "practice_session_end";

export type SiteEventProps = Record<string, string | number | boolean | null | undefined>;

export const EVENTS_ENDPOINT = "/api/_site/events";

type ShipsiteEvent = { name: string; path: string; at: string };

declare global {
  interface Window {
    __shipsiteEvents?: ShipsiteEvent[];
    gtag?: (...args: unknown[]) => void;
    plausible?: (name: string, options?: { props?: Record<string, unknown> }) => void;
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
  }
}

const CONSENT_KEY = "shipsite-consent";
const SID_KEY = "shipsite-sid";
const SID_TS_KEY = "shipsite-sid-at";
const SID_MAX_AGE_MS = 30 * 60 * 1000;

/** The site's measurement mode, as its privacy page states it. */
function measurementMode(): string {
  const config = siteConfig as unknown as { runtimePrivacy?: { analytics?: string } };
  return config.runtimePrivacy?.analytics || "aggregate";
}

/**
 * The visit's id, only in the "session" mode after consent. In every other
 * mode nothing is kept in the browser at all.
 */
function visitId(): string {
  if (measurementMode() !== "session") return "";
  if (typeof window === "undefined") return "";
  try {
    if (window.sessionStorage.getItem(CONSENT_KEY) !== "granted") return "";
    const now = Date.now();
    const stored = window.sessionStorage.getItem(SID_KEY) || "";
    const at = Number(window.sessionStorage.getItem(SID_TS_KEY) || "0");
    if (stored && now - at < SID_MAX_AGE_MS) {
      window.sessionStorage.setItem(SID_TS_KEY, String(now));
      return stored;
    }
    const sid = randomHex(8);
    window.sessionStorage.setItem(SID_KEY, sid);
    window.sessionStorage.setItem(SID_TS_KEY, String(now));
    return sid;
  } catch {
    return "";
  }
}

/** 16 lowercase hex characters, made for this page load only. */
export function randomHex(bytes: number): string {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return Array.from(buffer, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function forwardToPlatforms(name: SiteEventName, props: SiteEventProps): void {
  if (typeof window === "undefined") return;
  const plain: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined) continue;
    plain[key] = value;
  }
  try {
    window.gtag?.("event", name, plain);
  } catch {
    /* a vendor that is not loaded never breaks the page */
  }
  try {
    window.plausible?.(name, { props: plain });
  } catch {
    /* same */
  }
  try {
    const clarity = window.clarity;
    clarity?.("event", name);
    clarity?.("set", "funnel_step", name);
  } catch {
    /* same */
  }
}

/**
 * Reports one event. It never throws into the visitor's flow: a failed
 * report must not break the tool.
 */
export function reportEvent(name: SiteEventName, props: SiteEventProps = {}): void {
  if (typeof window === "undefined") return;
  const path = window.location.pathname;
  const at = new Date().toISOString();

  try {
    const list = window.__shipsiteEvents || [];
    list.push({ name, path, at });
    window.__shipsiteEvents = list;
  } catch {
    /* the array is a convenience, never a requirement */
  }

  forwardToPlatforms(name, props);

  const body = JSON.stringify({ name, path, props, sid: visitId() });
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon(EVENTS_ENDPOINT, new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch(EVENTS_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).then((response) => {
      // A keepalive fetch whose response is never read stays open forever and
      // the page never goes network-idle again.
      response.body?.cancel();
    }).catch(() => undefined);
  } catch {
    /* a failed report never blocks the visitor */
  }
}
