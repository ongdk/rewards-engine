import {
  activityEvents,
  ledgerEntries,
  partnerUserMaps,
  redemptions,
  rewards,
  users,
} from '../db/schema.js';
import { createSelectSchema } from '../lib/drizzle-zod.js';
import { z } from '../lib/zod.js';
import { registry } from './registry.js';

export const userSchema = registry.register('User', createSelectSchema(users).omit({ passwordHash: true }));

/** Stored shape of activity_events.canonical_payload (see adapters/types CanonicalActivity). */
export const canonicalActivityPayloadSchema = registry.register(
  'CanonicalActivityPayload',
  z.object({
    partnerId: z.enum(['trip-com', 'uber']),
    idempotencyKey: z.string().min(1),
    externalUserId: z.string().min(1),
    activityType: z.enum(['signup', 'referral', 'purchase']),
    occurredAt: z.iso.datetime(),
    metadata: z.union([
      z.object({
        amountCents: z.number().int().nonnegative(),
        currency: z.string().min(1),
      }),
      z.object({}),
    ]),
  }),
);

export const activityEventSchema = registry.register(
  'ActivityEvent',
  createSelectSchema(activityEvents).extend({
    canonicalPayload: canonicalActivityPayloadSchema.nullable(),
  }),
);

export const ledgerEntrySchema = registry.register('LedgerEntry', createSelectSchema(ledgerEntries));

export const rewardSchema = registry.register(
  'Reward',
  createSelectSchema(rewards).pick({
    id: true,
    name: true,
    description: true,
    costPoints: true,
  }),
);

export const healthResponseSchema = registry.register(
  'HealthResponse',
  z.object({
    ok: z.boolean().openapi({ example: true }),
  }),
);

export const partnersListResponseSchema = registry.register(
  'PartnersListResponse',
  z.object({
    partners: z.array(z.string()).openapi({ example: ['trip-com', 'uber'] }),
  }),
);

/** Webhook credit summary — subset of ActivityEvent returned to partners. */
export const creditedActivitySchema = registry.register(
  'CreditedActivity',
  createSelectSchema(activityEvents).pick({
    partnerId: true,
    idempotencyKey: true,
    userId: true,
    activityType: true,
    pointsAwarded: true,
    occurredAt: true,
  }),
);

export const creditResultSchema = registry.register(
  'CreditResult',
  z.object({
    status: z.enum(['credited', 'duplicate']),
    activity: creditedActivitySchema,
  }),
);

export const activityWebhookResponseSchema = registry.register(
  'ActivityWebhookResponse',
  z.object({
    results: z.array(creditResultSchema),
  }),
);

export const apiErrorSchema = registry.register(
  'ApiError',
  z.object({
    error: z.string(),
    code: z.string().optional(),
    details: z.unknown().optional(),
    partnerId: z.string().optional(),
    knownPartners: z.array(z.string()).optional(),
  }),
);

export const authResponseSchema = registry.register(
  'AuthResponse',
  z.object({
    token: z.string(),
    user: userSchema,
  }),
);

export const balanceResponseSchema = registry.register(
  'BalanceResponse',
  z.object({
    userId: z.uuid(),
    balance: z.number().int(),
  }),
);

/** Activity event fields exposed on transactions (DB shape, without userId/rawPayload). */
export const transactionActivityEventSchema = registry.register(
  'TransactionActivityEvent',
  createSelectSchema(activityEvents)
    .omit({
      userId: true,
      rawPayload: true,
      createdAt: true,
    })
    .extend({
      canonicalPayload: canonicalActivityPayloadSchema.nullable(),
    }),
);

/** Redemption + nested reward (DB shape, without userId). */
export const transactionRedemptionSchema = registry.register(
  'TransactionRedemption',
  createSelectSchema(redemptions)
    .omit({ userId: true })
    .extend({
      reward: rewardSchema.nullable(),
    }),
);

export const transactionSchema = registry.register(
  'Transaction',
  createSelectSchema(ledgerEntries)
    .omit({ userId: true })
    .extend({
      activityEvent: transactionActivityEventSchema.nullable(),
      redemption: transactionRedemptionSchema.nullable(),
    }),
);

export const transactionsResponseSchema = registry.register(
  'TransactionsResponse',
  z.object({
    userId: z.uuid(),
    transactions: z.array(transactionSchema),
    limit: z.number().int(),
    offset: z.number().int(),
  }),
);

export const rewardsListResponseSchema = registry.register(
  'RewardsListResponse',
  z.object({
    rewards: z.array(rewardSchema),
  }),
);

export const redeemResultSchema = registry.register(
  'RedeemResult',
  z.object({
    redemption: z.object({
      id: z.number().int(),
      userId: z.uuid(),
      rewardId: z.uuid(),
      rewardName: z.string(),
      quantity: z.number().int(),
      pointsSpent: z.number().int(),
      balanceAfter: z.number().int(),
      createdAt: z.string(),
    }),
  }),
);
