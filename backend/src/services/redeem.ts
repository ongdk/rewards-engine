import { and, eq } from "drizzle-orm";

import { db } from "../db/index.js";
import { ledgerEntries, redemptions, rewards, users } from "../db/schema.js";
import { AppError } from "../lib/errors.js";
import { sumBalance } from "./ledger.js";

export class RedeemError extends AppError {
  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: unknown,
  ) {
    super(statusCode, message, code, details);
  }
}

export type RewardListItem = {
  id: string;
  name: string;
  description: string | null;
  costPoints: number;
};

export type RedeemResult = {
  redemption: {
    id: number;
    userId: string;
    rewardId: string;
    rewardName: string;
    quantity: number;
    pointsSpent: number;
    balanceAfter: number;
    createdAt: string;
  };
};

export async function listRewards(): Promise<RewardListItem[]> {
  const rows = await db
    .select({
      id: rewards.id,
      name: rewards.name,
      description: rewards.description,
      costPoints: rewards.costPoints,
    })
    .from(rewards)
    .where(eq(rewards.active, true))
    .orderBy(rewards.costPoints, rewards.name);

  return rows;
}

/**
 * Redeem points for a catalog reward.
 * Serializes per-user via `SELECT … FOR UPDATE` on the user row so concurrent
 * redeems cannot double-spend the same balance.
 */
export async function redeemReward(input: {
  userId: string;
  rewardId: string;
  quantity?: number;
}): Promise<RedeemResult> {
  const { userId, rewardId } = input;
  const quantity = input.quantity ?? 1;

  return db.transaction(async (tx) => {
    // Serialize concurrent redeems for this user
    const [lockedUser] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");

    if (!lockedUser) {
      throw new RedeemError(404, "USER_NOT_FOUND", "User not found", {
        userId,
      });
    }

    const [reward] = await tx
      .select()
      .from(rewards)
      .where(and(eq(rewards.id, rewardId), eq(rewards.active, true)))
      .limit(1);

    if (!reward) {
      throw new RedeemError(
        404,
        "REWARD_NOT_FOUND",
        "Reward not found or inactive",
        { rewardId },
      );
    }

    const pointsSpent = reward.costPoints * quantity;
    const balance = await sumBalance(tx, userId);
    if (balance < pointsSpent) {
      throw new RedeemError(
        409,
        "INSUFFICIENT_BALANCE",
        "Insufficient points to redeem this reward",
        {
          balance,
          costPoints: reward.costPoints,
          quantity,
          pointsRequired: pointsSpent,
          rewardId: reward.id,
        },
      );
    }

    const [redemption] = await tx
      .insert(redemptions)
      .values({
        userId,
        rewardId: reward.id,
        quantity,
        pointsSpent,
      })
      .returning();

    await tx.insert(ledgerEntries).values({
      userId,
      type: "DEBIT",
      points: pointsSpent,
      reason: "REDEMPTION",
      redemptionId: redemption.id,
    });

    return {
      redemption: {
        id: redemption.id,
        userId: redemption.userId,
        rewardId: reward.id,
        rewardName: reward.name,
        quantity,
        pointsSpent,
        balanceAfter: balance - pointsSpent,
        createdAt: redemption.createdAt,
      },
    };
  });
}
