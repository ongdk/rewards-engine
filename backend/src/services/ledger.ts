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
  transactionSchema,
  transactionsResponseSchema,
} from "../openapi/models.js";

type BalanceResponse = z.infer<typeof balanceResponseSchema>;
type Transaction = z.infer<typeof transactionSchema>;
type TransactionsResponse = z.infer<typeof transactionsResponseSchema>;

function describeTransaction(row: {
  type: "CREDIT" | "DEBIT";
  reason: "ACTIVITY" | "REDEMPTION" | "ADJUSTMENT";
  partnerId: string | null;
  activityType: string | null;
  rewardName: string | null;
  quantity: number | null;
}): string {
  if (row.reason === "ACTIVITY") {
    const partner = row.partnerId ?? "partner";
    const activity = row.activityType ?? "activity";
    return `${partner} ${activity}`;
  }
  if (row.reason === "REDEMPTION") {
    if (!row.rewardName) return "Reward redemption";
    const qty = row.quantity ?? 1;
    return qty > 1
      ? `Redeemed: ${row.rewardName} × ${qty}`
      : `Redeemed: ${row.rewardName}`;
  }
  return "Adjustment";
}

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
    .select({
      id: ledgerEntries.id,
      type: ledgerEntries.type,
      points: ledgerEntries.points,
      reason: ledgerEntries.reason,
      createdAt: ledgerEntries.createdAt,
      partnerId: activityEvents.partnerId,
      activityType: activityEvents.activityType,
      activityReferenceId: activityEvents.idempotencyKey,
      redemptionId: redemptions.id,
      rewardName: rewards.name,
      quantity: redemptions.quantity,
    })
    .from(ledgerEntries)
    .leftJoin(
      activityEvents,
      eq(ledgerEntries.activityEventId, activityEvents.id),
    )
    .leftJoin(redemptions, eq(ledgerEntries.redemptionId, redemptions.id))
    .leftJoin(rewards, eq(redemptions.rewardId, rewards.id))
    .where(eq(ledgerEntries.userId, userId))
    .orderBy(desc(ledgerEntries.createdAt), desc(ledgerEntries.id))
    .limit(limit)
    .offset(offset);

  const transactions: Transaction[] = rows.map((row) => ({
    id: row.id,
    type: row.type,
    points: row.points,
    reason: row.reason,
    createdAt: row.createdAt,
    partnerId: row.partnerId ?? null,
    activityType: row.activityType ?? null,
    referenceId:
      row.activityReferenceId ??
      (row.redemptionId != null ? String(row.redemptionId) : null),
    description: describeTransaction(row),
  }));

  return {
    userId,
    transactions,
    limit,
    offset,
  };
}
