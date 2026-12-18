"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

interface Me {
  signedIn: boolean;
  email?: string;
  name?: string | null;
  picture?: string | null;
  tier?: string;
  billing_period?: string | null;
  pro_until_iso?: string | null;
  usage?: {
    saved_practices_used: number;
    saved_practices_limit: number;
    recordings_used: number;
    recordings_limit: number;
    library_mb: number;
  };
}

const TIER_LABEL: Record<string, string> = {
  free: "Free",
  practice: "Practice Monthly",
  "practice-annual": "Practice Yearly",
  studio: "Studio Monthly",
  "studio-annual": "Studio Yearly",
};

/**
 * Header account entry. Signed out it offers Google sign-in (only once the
 * backend reports sign_in_ready); signed in, clicking the avatar opens the
 * entitlement panel: plan, expiry, saved-practice and recording usage.
 */
export default function AccountButton() {
  const [me, setMe] = useState<Me | null>(null);
  // Render the sign-in link immediately (SSR included): it is a plain anchor
  // to the OAuth start route, so it works even before/without hydration.
  // Only hide it if the backend explicitly reports sign-in unconfigured.
  const [signInReady, setSignInReady] = useState(true);
  const pathname = usePathname() || "/pricing/";
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const loadMe = () => {
      fetch("/api/auth/me", { cache: "no-store", credentials: "same-origin" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (active) setMe(d?.signedIn ? d : null); })
        .catch(() => {});
    };
    fetch("/api/auth/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (active && d && d.sign_in_ready === false) setSignInReady(false); })
      .catch(() => {});
    loadMe();
    // Returning from the Google OAuth redirect can restore the page from
    // bfcache with the pre-login header; re-check the session then.
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) loadMe(); };
    window.addEventListener("pageshow", onShow);
    window.addEventListener("focus", loadMe);
    return () => {
      active = false;
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("focus", loadMe);
    };
  }, []);

  if (!me) {
    if (!signInReady) return null;
    return (
      <a
        className="header-action account-signin"
        href={`/api/auth/google/start?returnTo=${encodeURIComponent(pathname)}`}
      >
        Sign in
      </a>
    );
  }

  const tier = me.tier ?? "free";
  const expiry = me.pro_until_iso ? me.pro_until_iso.slice(0, 10) : null;
  const daysLeft = me.pro_until_iso
    ? Math.max(0, Math.ceil((Date.parse(me.pro_until_iso) - Date.now()) / 86400000))
    : null;

  return (
    <span className="account-wrap">
      <button
        type="button"
        className="account-btn"
        aria-expanded={open}
        aria-label={`Account: ${me.name ?? me.email}, ${TIER_LABEL[tier] ?? tier} plan`}
        onClick={() => setOpen((v) => !v)}
      >
        {me.picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="account-avatar" src={me.picture} alt="" width={28} height={28} referrerPolicy="no-referrer" />
        ) : (
          <span className="account-avatar account-avatar--fallback" aria-hidden="true">
            {(me.name ?? me.email ?? "?").slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="account-plan">{TIER_LABEL[tier] ?? tier}</span>
      </button>
      {open ? (
        <span className="account-panel" role="dialog" aria-label="Your account">
          <strong>{me.name ?? me.email}</strong>
          <span>{me.email}</span>
          <span>
            Plan: {TIER_LABEL[tier] ?? tier}
            {expiry ? ` · until ${expiry}${daysLeft !== null ? ` (${daysLeft} days left)` : ""}` : ""}
          </span>
          {me.usage ? (
            <>
              <span>Saved practices: {me.usage.saved_practices_used} / {me.usage.saved_practices_limit}</span>
              <span>Recordings this month: {me.usage.recordings_used} / {me.usage.recordings_limit}</span>
              <span>Library storage: {me.usage.library_mb} MB</span>
            </>
          ) : null}
          <a href="/pricing/">{tier === "free" ? "Upgrade" : "Renew or change plan"}</a>
          <a href="/api/pay/portal">Billing</a>
          <a href="/api/auth/logout">Sign out</a>
        </span>
      ) : null}
    </span>
  );
}
