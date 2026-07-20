import { desc, eq, sql } from "drizzle-orm";

import { db, type Db, type DbTransaction } from "../db/index.js";
import {
  activityEvents,
  ledgerEntries,
  redemptions,
  rewards,
} from "../db/schema.js";
import type { z } from "../lib/zod.js";
import {
  balanceResponseSchema,
  canonicalActivityPayloadSchema,
  transactionSchema,
  transactionsResponseSchema,
} from "../openapi/models.js";

type BalanceResponse = z.infer<typeof balanceResponseSchema>;
type Transaction = z.infer<typeof transactionSchema>;
type TransactionsResponse = z.infer<typeof transactionsResponseSchema>;
type CanonicalActivityPayload = z.infer<typeof canonicalActivityPayloadSchema>;

/** One-level nested selects (drizzle); reward is joined as a sibling then attached under redemption. */
const transactionSelect = {
  id: ledgerEntries.id,
  type: ledgerEntries.type,
  points: ledgerEntries.points,
  reason: ledgerEntries.reason,
  activityEventId: ledgerEntries.activityEventId,
  redemptionId: ledgerEntries.redemptionId,
  createdAt: ledgerEntries.createdAt,
  activityEvent: {
    id: activityEvents.id,
    partnerId: activityEvents.partnerId,
    idempotencyKey: activityEvents.idempotencyKey,
    activityType: activityEvents.activityType,
    pointsAwarded: activityEvents.pointsAwarded,
    occurredAt: activityEvents.occurredAt,
    canonicalPayload: activityEvents.canonicalPayload,
  },
  redemption: {
    id: redemptions.id,
    rewardId: redemptions.rewardId,
    quantity: redemptions.quantity,
    pointsSpent: redemptions.pointsSpent,
    createdAt: redemptions.createdAt,
  },
  reward: {
    id: rewards.id,
    name: rewards.name,
    description: rewards.description,
    costPoints: rewards.costPoints,
  },
};

/** Balance = Σ credits − Σ debits. Works with `db` or a transaction. */
export async function sumBalance(
  executor: Db | DbTransaction,
  userId: string,
): Promise<number> {
  const [row] = await executor
    .select({
      balance: sql<number>`coalesce(
        sum(
          case
            when ${ledgerEntries.type} = 'CREDIT' then ${ledgerEntries.points}
            else -${ledgerEntries.points}
          end
        ),
        0
      )`.mapWith(Number),
    })
    .from(ledgerEntries)
    .where(eq(ledgerEntries.userId, userId));

  return row?.balance ?? 0;
}

export async function getBalance(userId: string): Promise<BalanceResponse> {
  return {
    userId,
    balance: await sumBalance(db, userId),
  };
}

export async function getTransactions(
  userId: string,
  options: { limit: number; offset: number },
): Promise<TransactionsResponse> {
  const { limit, offset } = options;

  const rows = await db
    .select(transactionSelect)
    .from(ledgerEntries)
    .leftJoin(activityEvents, eq(ledgerEntries.activityEventId, activityEvents.id))
    .leftJoin(redemptions, eq(ledgerEntries.redemptionId, redemptions.id))
    .leftJoin(rewards, eq(redemptions.rewardId, rewards.id))
    .where(eq(ledgerEntries.userId, userId))
    .orderBy(desc(ledgerEntries.createdAt), desc(ledgerEntries.id))
    .limit(limit)
    .offset(offset);

  return {
    userId,
    transactions: rows.map((row): Transaction => {
      return {
        id: row.id,
        type: row.type,
        points: row.points,
        reason: row.reason,
        activityEventId: row.activityEventId,
        redemptionId: row.redemptionId,
        createdAt: row.createdAt,
        activityEvent:
          row.activityEvent?.id != null
            ? {
                id: row.activityEvent.id,
                partnerId: row.activityEvent.partnerId!,
                idempotencyKey: row.activityEvent.idempotencyKey!,
                activityType: row.activityEvent.activityType!,
                pointsAwarded: row.activityEvent.pointsAwarded!,
                occurredAt: row.activityEvent.occurredAt!,
                // jsonb column is untyped at the driver; credits store CanonicalActivity
                canonicalPayload: (row.activityEvent.canonicalPayload ??
                  null) as CanonicalActivityPayload | null,
              }
            : null,
        redemption:
          row.redemption?.id != null
            ? {
                id: row.redemption.id,
                rewardId: row.redemption.rewardId!,
                quantity: row.redemption.quantity!,
                pointsSpent: row.redemption.pointsSpent!,
                createdAt: row.redemption.createdAt!,
                reward:
                  row.reward?.id != null
                    ? {
                        id: row.reward.id,
                        name: row.reward.name!,
                        description: row.reward.description,
                        costPoints: row.reward.costPoints!,
                      }
                    : null,
              }
            : null,
      };
    }),
    limit,
    offset,
  };
}
