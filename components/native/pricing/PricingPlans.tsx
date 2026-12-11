"use client";

import { useEffect, useState } from "react";
import type { PlanTier } from "../../../lib/metronome/plans";
import OfferCountdown from "./OfferCountdown";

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
  /** The saving the approved copy states for the yearly view, as a number. */
  savePct: string;
  /** The single date the new-customer offer ends on. */
  deadline: string | null;
}

const money = (value: number) => `$${value.toFixed(2)}`;

/**
 * The pricing cards. The billing period switches between the monthly and
 * the yearly view of every plan; both views stay in the page's HTML, so a
 * yearly price and its checkout link are there before any script runs.
 */
export default function PricingPlans({ tiers, labels, forLines, savePct, deadline }: Props) {
  const [billing, setBilling] = useState<"month" | "year">("month");

  const free = tiers.find((tier) => tier.id === "free");
  const practice = tiers.find((tier) => tier.id === "practice");
  const practiceYear = tiers.find((tier) => tier.id === "practice-annual");
  const studio = tiers.find((tier) => tier.id === "studio");
  const studioYear = tiers.find((tier) => tier.id === "studio-annual");

  if (!free || !practice || !practiceYear || !studio || !studioYear) return null;

  const hidden = (active: "month" | "year") => (billing === active ? undefined : { display: "none" });

  const practiceMonthly = practice.first_payment_usd ?? practice.price_usd;
  const practiceYearlyMonth = practiceYear.price_usd / 12;
  const studioYearlyMonth = studioYear.price_usd / 12;

  return (
    <>
      <div className="billing-toggle" role="group" aria-label="Billing period">
        <button
          type="button"
          aria-pressed={billing === "month"}
          onClick={() => setBilling("month")}
        >
          Monthly
        </button>
        <button
          type="button"
          aria-pressed={billing === "year"}
          onClick={() => setBilling("year")}
        >
          Yearly — save {savePct}%
        </button>
      </div>

      <p className="plan__intro" data-pricing-note>
        {labels.note}
      </p>

      <div className="plans" id="plans">
        <article className="plan">
          <h3 className="plan__name">{free.name}</h3>
          <p className="plan__price">
            <span className="plan__amount">{money(free.price_usd)}</span>
          </p>
          <ul className="plan__list">
            {free.entitlements.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <a className="btn" href="/">
            {labels.free}
          </a>
        </article>

        <article className="plan plan--featured" data-shipsite-paywall>
          <p className="plan__badge">Most popular</p>
          <h3 className="plan__name">{practice.name}</h3>
          {forLines.practice ? <p className="plan__for">{forLines.practice}</p> : null}

          <div className="plan__price" style={hidden("month")}>
            <span className="plan__amount">{money(practiceMonthly)}</span>
            {practice.first_payment_usd !== null ? (
              <span className="plan__was">{money(practice.price_usd)}</span>
            ) : null}
            <p className="plan__note">
              {practice.first_payment_usd !== null
                ? `then ${money(practice.price_usd)}/mo`
                : "a month"}
            </p>
            {practice.first_payment_usd !== null && deadline ? (
              <>
                <p className="plan__note">New customers only, until 31 March 2027</p>
                <OfferCountdown deadline={deadline} />
              </>
            ) : null}
          </div>

          <div className="plan__price" style={hidden("year")}>
            <span className="plan__amount">{money(practiceYear.price_usd)}</span>
            <p className="plan__note">a year</p>
            <p className="plan__note">
              {money(practiceYearlyMonth)} a month, save {savePct}%
            </p>
          </div>

          <ul className="plan__list">
            {practice.entitlements.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>

          <p className="plan__refund" data-plan-refund>
            {labels.refund}
          </p>

          <a
            className="btn btn--primary"
            style={hidden("month")}
            href="/contact/?plan=practice"
           
            data-plan="practice"
          >
            {labels.practice}
          </a>
          <a
            className="btn btn--primary"
            style={hidden("year")}
            href="/contact/?plan=practice-annual"
           
            data-plan="practice-annual"
          >
            {labels.practice}
          </a>
        </article>

        <article className="plan" data-shipsite-paywall>
          <p className="plan__badge">Top tier</p>
          <h3 className="plan__name">{studio.name}</h3>
          {forLines.studio ? <p className="plan__for">{forLines.studio}</p> : null}

          <div className="plan__price" style={hidden("month")}>
            <span className="plan__amount">{money(studio.price_usd)}</span>
            <p className="plan__note">a month</p>
          </div>

          <div className="plan__price" style={hidden("year")}>
            <span className="plan__amount">{money(studioYear.price_usd)}</span>
            <p className="plan__note">a year</p>
            <p className="plan__note">
              {money(studioYearlyMonth)} a month, save {savePct}%
            </p>
          </div>

          <ul className="plan__list">
            {studio.entitlements.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>

          <p className="plan__refund" data-plan-refund>
            {labels.refund}
          </p>

          <a
            className="btn"
            style={hidden("month")}
            href="/contact/?plan=studio"
           
            data-plan="studio"
          >
            {labels.studio}
          </a>
          <a
            className="btn"
            style={hidden("year")}
            href="/contact/?plan=studio-annual"
           
            data-plan="studio-annual"
          >
            {labels.studio}
          </a>
        </article>
      </div>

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
