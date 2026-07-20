import type { ActivityType, CanonicalActivity, PartnerId } from "../adapters/types.js";

type PointsRule = {
  /** Flat points for this activity type. */
  base: number;
  /**
   * For amount-based awards: 1 point per this many cents.
   * e.g. 100 → +1 pt per $1; 50 → +2 pts per $1.
   */
  centsPerPoint?: number;
};

/** Per-partner scoring — partners earn at different rates. */
const PARTNER_POINTS: Record<PartnerId, Partial<Record<ActivityType, PointsRule>>> =
  {
    "trip-com": {
      signup: { base: 200 },
      referral: { base: 100 },
      // Travel bookings: higher base + 2 pts per $1
      purchase: { base: 50, centsPerPoint: 50 },
    },
    uber: {
      signup: { base: 50 },
      referral: { base: 25 },
      // Rides/eats: lower base + 1 pt per $1
      purchase: { base: 5, centsPerPoint: 100 },
    },
  };

function amountCentsFrom(activity: CanonicalActivity): number {
  if ("amountCents" in activity.metadata) {
    return activity.metadata.amountCents;
  }
  return 0;
}

/** Resolve points for a canonical activity using partner-specific rules. */
export function calculatePoints(activity: CanonicalActivity): number {
  const rule = PARTNER_POINTS[activity.partnerId]?.[activity.activityType];
  if (!rule) {
    return 0;
  }

  if (rule.centsPerPoint != null && rule.centsPerPoint > 0) {
    const amountBonus = Math.floor(
      amountCentsFrom(activity) / rule.centsPerPoint,
    );
    return rule.base + amountBonus;
  }

  return rule.base;
}
