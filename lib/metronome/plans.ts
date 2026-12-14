import raw from "./plans.json";

/** One tier of the pricing contract, in the shape the pages and the Worker read. */
export interface PlanTier {
  id: string;
  name: string;
  billing_period: "none" | "month" | "year";
  price_usd: number;
  limits: {
    saved_practices: number;
    recordings_per_month: number;
    library_mb: number;
  };
  entitlements: string[];
}

/**
 * The tiers come from one file, so the pricing page, the API and the Worker
 * never tell a visitor two different numbers. Monthly and yearly are
 * separate cards shown side by side; yearly carries larger allowances.
 */
export const PLAN_TIERS: PlanTier[] = raw as unknown as PlanTier[];

export function planTier(id: string): PlanTier | undefined {
  return PLAN_TIERS.find((tier) => tier.id === id);
}
