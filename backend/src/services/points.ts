import type { ActivityType, CanonicalActivity, PartnerId } from '../adapters/types.js';

type PointsRule = {
  /** Flat points for this activity type. */
  base: number;
  /**
   * For amount-based awards: 1 point per this many cents (HKD).
   * 100 → +1 pt per HKD 1.
   */
  centsPerPoint?: number;
};

/** Per-partner scoring — ~1 pt per HKD spent on purchases; partners differ on bonuses. */
const PARTNER_POINTS: Record<PartnerId, Partial<Record<ActivityType, PointsRule>>> = {
  'trip-com': {
    signup: { base: 200 },
    referral: { base: 100 },
    purchase: { base: 0, centsPerPoint: 100 },
  },
  uber: {
    signup: { base: 50 },
    referral: { base: 25 },
    purchase: { base: 0, centsPerPoint: 100 },
  },
};

function amountCentsFrom(activity: CanonicalActivity): number {
  if ('amountCents' in activity.metadata) {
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
    const amountBonus = Math.floor(amountCentsFrom(activity) / rule.centsPerPoint);
    return rule.base + amountBonus;
  }

  return rule.base;
}
