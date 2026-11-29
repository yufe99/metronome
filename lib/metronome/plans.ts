import raw from "./plans.json";

/** One tier of the pricing contract, in the shape the pages and the Worker read. */
export interface PlanTier {
  id: string;
  name: string;
  billing_period: "none" | "month" | "year";
  price_usd: number;
  first_payment_usd: number | null;
  intro_ends_at: string | null;
  limits: {
    saved_practices: number;
    recordings_per_month: number;
    library_mb: number;
  };
  entitlements: string[];
}

/**
 * The tiers come from one file, so the pricing page, the API and the Worker
 * never tell a visitor two different numbers. The monthly Practice tier
 * carries the new-customer first-month price and the single date the offer
 * ends on; every page that shows a countdown reads that same date.
 */
export const PLAN_TIERS: PlanTier[] = (raw as unknown as PlanTier[]).map((tier) => ({
  ...tier,
  first_payment_usd: tier.first_payment_usd ?? null,
  intro_ends_at: tier.intro_ends_at ?? null,
}));

export function planTier(id: string): PlanTier | undefined {
  return PLAN_TIERS.find((tier) => tier.id === id);
}

/** The one date the new-customer offer ends on. */
export const INTRO_OFFER_ENDS_AT =
  PLAN_TIERS.find((tier) => tier.first_payment_usd !== null)?.intro_ends_at ?? null;
