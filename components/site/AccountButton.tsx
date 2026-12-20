"use client";

import { useEffect, useState } from "react";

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
  const [signInReady, setSignInReady] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (active) setSignInReady(Boolean(d?.sign_in_ready)); })
      .catch(() => {});
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (active && d?.signedIn) setMe(d); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  if (!me) {
    if (!signInReady) return null;
    return (
      <a className="header-action" href="/api/auth/google/start?returnTo=/pricing/">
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
