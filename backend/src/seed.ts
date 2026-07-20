import { and, count, eq } from 'drizzle-orm';
import type { ActivityType, PartnerId } from './adapters/types.js';
import { db } from './db/index.js';
import { activityEvents, ledgerEntries, partnerUserMaps, redemptions, rewards, users } from './db/schema.js';
import { hashPassword } from './lib/password.js';
import { calculatePoints } from './services/points.js';

const DEMO_PASSWORD = 'password';
const ACTIVITIES_PER_USER = 500;
const INSERT_BATCH_SIZE = 100;

const DEMO_USERS = [
  { name: 'ada', tripExternalId: 'TC-88231', uberExternalId: 'rider_789' },
  { name: 'grace', tripExternalId: 'TC-99102', uberExternalId: 'rider_456' },
  { name: 'alan', tripExternalId: 'TC-10442', uberExternalId: 'rider_104' },
  {
    name: 'katherine',
    tripExternalId: 'TC-21553',
    uberExternalId: 'rider_215',
  },
  {
    name: 'margaret',
    tripExternalId: 'TC-32664',
    uberExternalId: 'rider_326',
  },
] as const;

/**
 * Catalog priced at ~100 pts per HKD 1 face value (~1% back at 1 pt/HKD earn).
 * Coffee ≈ HKD 40; partner credits / gift cards use round HKD amounts.
 */
const DEMO_REWARDS = [
  {
    name: 'Starbucks Coffee Voucher',
    description: 'One free tall drink at Starbucks (~HKD 40, mock voucher).',
    costPoints: 4000,
  },
  {
    name: 'Uber HKD 50 Ride Credit',
    description: 'Partner credit toward Uber rides (mock).',
    costPoints: 5000,
  },
  {
    name: 'Trip.com HKD 100 Travel Credit',
    description: 'Partner credit toward Trip.com bookings (mock).',
    costPoints: 10000,
  },
  {
    name: 'Starbucks HKD 100 Gift Card',
    description: 'Digital HKD 100 Starbucks gift card (mock).',
    costPoints: 10000,
  },
] as const;

/**
 * Redemptions spread through the year per demo user. Mostly coffee vouchers,
 * with occasional partner credits and a rare gift card.
 */
const DEMO_REDEMPTION_PLANS = [
  { rewardName: 'Starbucks Coffee Voucher', quantity: 1 },
  { rewardName: 'Starbucks Coffee Voucher', quantity: 2 },
  { rewardName: 'Uber HKD 50 Ride Credit', quantity: 1 },
  { rewardName: 'Starbucks Coffee Voucher', quantity: 1 },
  { rewardName: 'Trip.com HKD 100 Travel Credit', quantity: 1 },
  { rewardName: 'Starbucks Coffee Voucher', quantity: 1 },
  { rewardName: 'Uber HKD 50 Ride Credit', quantity: 1 },
  { rewardName: 'Starbucks HKD 100 Gift Card', quantity: 1 },
  { rewardName: 'Starbucks Coffee Voucher', quantity: 3 },
  { rewardName: 'Trip.com HKD 100 Travel Credit', quantity: 1 },
  { rewardName: 'Starbucks Coffee Voucher', quantity: 1 },
  { rewardName: 'Uber HKD 50 Ride Credit', quantity: 2 },
] as const;

const PARTNERS: PartnerId[] = ['trip-com', 'uber'];
const ACTIVITY_TYPES: ActivityType[] = ['signup', 'referral', 'purchase'];

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

/** Deterministic-ish spread of timestamps over the last year (newest last). */
function timestampInLastYear(index: number, total: number): string {
  const now = Date.now();
  const offset = Math.floor(((total - 1 - index) / Math.max(total - 1, 1)) * YEAR_MS);
  // Small jitter so rows aren't perfectly evenly spaced
  const jitter = ((index * 37) % 86_400_000) - 43_200_000;
  return new Date(now - offset + jitter).toISOString();
}

function pickPartner(i: number): PartnerId {
  return PARTNERS[i % PARTNERS.length]!;
}

function pickActivityType(i: number): ActivityType {
  // Mostly purchases, occasional signup/referral
  if (i % 47 === 0) return 'signup';
  if (i % 23 === 0) return 'referral';
  return ACTIVITY_TYPES[2]!;
}

function amountCentsFor(i: number, partnerId: PartnerId, activityType: ActivityType): number {
  if (activityType !== 'purchase') return 0;
  if (partnerId === 'trip-com') {
    // HKD 400 – 8,000 (hotels / flights)
    return 40_000 + ((i * 137) % 760_000);
  }
  // Uber: HKD 40 – 250 (rides / eats)
  return 4_000 + ((i * 137) % 21_000);
}

async function ensureUser(name: string, passwordHash: string): Promise<{ id: string; name: string }> {
  const [existing] = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.name, name))
    .limit(1);

  if (existing) return existing;

  const [inserted] = await db
    .insert(users)
    .values({ name, passwordHash })
    .returning({ id: users.id, name: users.name });

  if (!inserted) {
    throw new Error(`Failed to seed user ${name}`);
  }
  return inserted;
}

async function ensurePartnerMap(partnerId: PartnerId, externalUserId: string, userId: string): Promise<void> {
  const [exact] = await db
    .select()
    .from(partnerUserMaps)
    .where(and(eq(partnerUserMaps.partnerId, partnerId), eq(partnerUserMaps.externalUserId, externalUserId)))
    .limit(1);

  if (!exact) {
    await db.insert(partnerUserMaps).values({
      partnerId,
      externalUserId,
      userId,
    });
  }
}

async function ensureRewards(): Promise<number> {
  let inserted = 0;
  for (const reward of DEMO_REWARDS) {
    const [existing] = await db.select({ id: rewards.id }).from(rewards).where(eq(rewards.name, reward.name)).limit(1);

    if (existing) continue;

    await db.insert(rewards).values(reward);
    inserted += 1;
  }
  return inserted;
}

async function userActivityCount(userId: string): Promise<number> {
  const [row] = await db.select({ value: count() }).from(activityEvents).where(eq(activityEvents.userId, userId));
  return Number(row?.value ?? 0);
}

async function seedActivitiesForUser(
  user: { id: string; name: string },
  demo: (typeof DEMO_USERS)[number],
): Promise<number> {
  const existing = await userActivityCount(user.id);
  if (existing > 0) {
    return 0;
  }

  let inserted = 0;

  for (let start = 0; start < ACTIVITIES_PER_USER; start += INSERT_BATCH_SIZE) {
    const end = Math.min(start + INSERT_BATCH_SIZE, ACTIVITIES_PER_USER);
    const activityRows = [];

    for (let i = start; i < end; i++) {
      const partnerId = pickPartner(i);
      const activityType = pickActivityType(i);
      const amountCents = amountCentsFor(i, partnerId, activityType);
      const occurredAt = timestampInLastYear(i, ACTIVITIES_PER_USER);
      const idempotencyKey = `seed_${user.name}_${i.toString().padStart(4, '0')}`;

      const canonical = {
        partnerId,
        idempotencyKey,
        externalUserId: partnerId === 'trip-com' ? demo.tripExternalId : demo.uberExternalId,
        activityType,
        occurredAt,
        metadata:
          activityType === 'purchase' ? { amountCents, currency: 'HKD' as const } : ({} as Record<string, never>),
      };

      const pointsAwarded = calculatePoints(canonical);

      activityRows.push({
        partnerId,
        idempotencyKey,
        userId: user.id,
        activityType,
        pointsAwarded,
        occurredAt,
        rawPayload: { seeded: true, index: i },
        canonicalPayload: canonical,
        createdAt: occurredAt,
      });
    }

    const insertedActivities = await db.insert(activityEvents).values(activityRows).returning({
      id: activityEvents.id,
      userId: activityEvents.userId,
      pointsAwarded: activityEvents.pointsAwarded,
      createdAt: activityEvents.createdAt,
    });

    await db.insert(ledgerEntries).values(
      insertedActivities.map((activity) => ({
        userId: activity.userId,
        type: 'CREDIT' as const,
        points: activity.pointsAwarded,
        reason: 'ACTIVITY' as const,
        activityEventId: activity.id,
        createdAt: activity.createdAt,
      })),
    );

    inserted += insertedActivities.length;
  }

  return inserted;
}

async function userRedemptionCount(userId: string): Promise<number> {
  const [row] = await db.select({ value: count() }).from(redemptions).where(eq(redemptions.userId, userId));
  return Number(row?.value ?? 0);
}

async function seedRedemptionsForUser(
  user: { id: string; name: string },
  catalog: { id: string; name: string; costPoints: number }[],
): Promise<number> {
  const existing = await userRedemptionCount(user.id);
  if (existing > 0) {
    return 0;
  }

  const byName = new Map(catalog.map((reward) => [reward.name, reward]));
  let inserted = 0;

  for (let i = 0; i < DEMO_REDEMPTION_PLANS.length; i++) {
    const plan = DEMO_REDEMPTION_PLANS[i]!;
    const reward = byName.get(plan.rewardName);
    if (!reward) {
      throw new Error(`Seed reward missing: ${plan.rewardName}`);
    }

    const pointsSpent = reward.costPoints * plan.quantity;
    // Interleave with activity history (skip the very start of the year)
    const activityIndex = Math.floor(((i + 1) / (DEMO_REDEMPTION_PLANS.length + 1)) * ACTIVITIES_PER_USER);
    const createdAt = timestampInLastYear(activityIndex, ACTIVITIES_PER_USER);

    const [redemption] = await db
      .insert(redemptions)
      .values({
        userId: user.id,
        rewardId: reward.id,
        quantity: plan.quantity,
        pointsSpent,
        createdAt,
      })
      .returning({ id: redemptions.id });

    if (!redemption) {
      throw new Error(`Failed to seed redemption for ${user.name}`);
    }

    await db.insert(ledgerEntries).values({
      userId: user.id,
      type: 'DEBIT',
      points: pointsSpent,
      reason: 'REDEMPTION',
      redemptionId: redemption.id,
      createdAt,
    });

    inserted += 1;
  }

  return inserted;
}

/**
 * Seed demo users, partner maps, reward catalog, ~500 activity/ledger credits
 * per user, and a year of redemption debits. Safe to re-run.
 */
export async function seed(): Promise<void> {
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  const rewardsSeeded = await ensureRewards();

  const catalog = await db
    .select({
      id: rewards.id,
      name: rewards.name,
      costPoints: rewards.costPoints,
    })
    .from(rewards)
    .orderBy(rewards.costPoints);

  const seededUsers: { id: string; name: string }[] = [];
  const partnerMapLabels: string[] = [];
  let activitiesSeeded = 0;
  let redemptionsSeeded = 0;

  for (const demo of DEMO_USERS) {
    const user = await ensureUser(demo.name, passwordHash);
    seededUsers.push(user);

    await ensurePartnerMap('trip-com', demo.tripExternalId, user.id);
    await ensurePartnerMap('uber', demo.uberExternalId, user.id);
    partnerMapLabels.push(`trip-com:${demo.tripExternalId}→${user.id}`, `uber:${demo.uberExternalId}→${user.id}`);

    activitiesSeeded += await seedActivitiesForUser(user, demo);
    redemptionsSeeded += await seedRedemptionsForUser(user, catalog);
  }

  console.log('Seed complete:', {
    users: seededUsers.map((u) => ({ name: u.name, id: u.id })),
    partnerMaps: partnerMapLabels,
    rewardsSeeded,
    rewards: catalog.map(({ name, costPoints }) => ({ name, costPoints })),
    activitiesSeeded,
    activitiesPerUser: ACTIVITIES_PER_USER,
    redemptionsSeeded,
    redemptionsPerUser: DEMO_REDEMPTION_PLANS.length,
    demoPassword: DEMO_PASSWORD,
  });
}
