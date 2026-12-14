"use client";

import { useEffect, useState } from "react";
import type { PlanTier } from "../../../lib/metronome/plans";

export interface PricingLabels {
  free: string;
  practice: string;
  studio: string;
  note: string;
  refund: string;
  resultsLine: string;
}

export interface PricingForLines {
  practice?: string;
  studio?: string;
}

interface Props {
  tiers: PlanTier[];
  labels: PricingLabels;
  forLines: PricingForLines;
}

const money = (value: number) => `$${value.toFixed(2)}`;
const periodLabel = (tier: PlanTier) =>
  tier.billing_period === "year" ? "a year" : tier.billing_period === "month" ? "a month" : "forever";

/**
 * The pricing cards: Free, Practice monthly, Practice yearly, Studio
 * monthly and Studio yearly side by side in one row — every price visible
 * at once, no Monthly/Yearly toggle hiding half of them. Yearly cards
 * carry the best-value badge and larger allowances.
 */
export default function PricingPlans({ tiers, labels, forLines }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [ready, setReady] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/pay/status")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (active) setReady(Boolean(data?.ready)); })
      .catch(() => { if (active) setReady(false); });
    return () => { active = false; };
  }, []);

  async function checkout(plan: string) {
    setBusy(plan);
    setNotice(null);
    try {
      const response = await fetch("/api/waffo/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        window.location.href = "/api/auth/google/start?returnTo=/pricing/";
        return;
      }
      if (data.checkout_url) {
        window.location.href = data.checkout_url;
        return;
      }
      setNotice("Payments are being activated — please try again soon.");
    } catch {
      setNotice("Payments are being activated — please try again soon.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <p className="plan__intro" data-pricing-note>
        {labels.note}
      </p>

      <div className="plans" id="plans">
        {tiers.map((tier) => {
          const yearly = tier.billing_period === "year";
          const paid = tier.price_usd > 0;
          const forLine = tier.id.startsWith("practice") ? forLines.practice : tier.id.startsWith("studio") ? forLines.studio : undefined;
          return (
            <article
              className={`plan${tier.id === "practice" ? " plan--featured" : ""}`}
              key={tier.id}
              {...(paid ? { "data-shipsite-paywall": true } : {})}
            >
              {yearly ? <p className="plan__badge">Best value</p> : tier.id === "practice" ? <p className="plan__badge">Most popular</p> : null}
              <h3 className="plan__name">
                {tier.name}
                {paid ? (yearly ? " Yearly" : " Monthly") : ""}
              </h3>
              {forLine && !yearly ? <p className="plan__for">{forLine}</p> : null}
              <p className="plan__price">
                <span className="plan__amount">{money(tier.price_usd)}</span>
              </p>
              <p className="plan__note">{periodLabel(tier)}</p>
              {yearly ? (
                <p className="plan__note">{money(tier.price_usd / 12)} a month, billed yearly</p>
              ) : null}
              <ul className="plan__list">
                {tier.entitlements.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {paid ? (
                <button
                  type="button"
                  className={`btn${tier.id.startsWith("practice") ? " btn--primary" : ""}`}
                  data-plan={tier.id}
                  disabled={busy !== null}
                  onClick={() => checkout(tier.id)}
                >
                  {busy === tier.id ? "Opening checkout…" : ready === false ? "Upgrade" : tier.id.startsWith("practice") ? labels.practice : labels.studio}
                </button>
              ) : (
                <a className="btn" href="/">
                  {labels.free}
                </a>
              )}
            </article>
          );
        })}
      </div>

      {notice ? <p className="plan__refund" role="status">{notice}</p> : null}
      <p className="plan__refund">{labels.refund}</p>
      <ResultsLine text={labels.resultsLine} />
    </>
  );
}

/** The real results count beside the offer: read from the site's own event
    record (the metronome's task_complete events of the last seven days), so
    it is a number that happened, never a claim. Nothing is shown until the
    count arrives, and nothing is invented when it does not. */
function ResultsLine({ text }: { text: string }) {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/results-count")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (active && data && typeof data.count === "number") setCount(data.count);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (count === null) return null;
  return (
    <p className="plan__refund" data-shipsite-results-line>
      {text.replace("{n}", String(count))}
    </p>
  );
}
