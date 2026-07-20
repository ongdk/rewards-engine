import { and, eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "@jest/globals";

import { db, pool } from "../db/index.js";
import {
  ledgerEntries,
  redemptions,
  rewards,
  users,
} from "../db/schema.js";
import { hashPassword } from "../lib/password.js";
import { getBalance } from "./ledger.js";
import { RedeemError, listRewards, redeemReward } from "./redeem.js";

const USER_NAME = "redeem-test-user";

let userId: string;
let coffeeRewardId: string;
let expensiveRewardId: string;

beforeAll(async () => {
  const passwordHash = await hashPassword("password");

  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.name, USER_NAME))
    .limit(1);

  if (existing) {
    userId = existing.id;
  } else {
    const [inserted] = await db
      .insert(users)
      .values({ name: USER_NAME, passwordHash })
      .returning();
    userId = inserted.id;
  }

  async function ensureReward(
    name: string,
    costPoints: number,
  ): Promise<string> {
    const [row] = await db
      .select()
      .from(rewards)
      .where(eq(rewards.name, name))
      .limit(1);
    if (row) return row.id;

    const [inserted] = await db
      .insert(rewards)
      .values({
        name,
        description: `${name} (test)`,
        costPoints,
        active: true,
      })
      .returning();
    return inserted.id;
  }

  coffeeRewardId = await ensureReward("Test Starbucks Coffee", 100);
  expensiveRewardId = await ensureReward("Test Expensive Reward", 50_000);
});

beforeEach(async () => {
  await db.delete(ledgerEntries).where(eq(ledgerEntries.userId, userId));
  await db.delete(redemptions).where(eq(redemptions.userId, userId));
});

afterAll(async () => {
  await pool.end();
});

async function creditPoints(points: number): Promise<void> {
  await db.insert(ledgerEntries).values({
    userId,
    type: "CREDIT",
    points,
    reason: "ADJUSTMENT",
  });
}

describe("listRewards", () => {
  test("returns active catalog entries", async () => {
    const catalog = await listRewards();
    expect(catalog.length).toBeGreaterThan(0);
    expect(catalog.some((r) => r.id === coffeeRewardId)).toBe(true);
  });
});

describe("redeemReward", () => {
  test("debits points and records redemption when balance is enough", async () => {
    await creditPoints(250);

    const result = await redeemReward({
      userId,
      rewardId: coffeeRewardId,
    });

    expect(result.redemption.pointsSpent).toBe(100);
    expect(result.redemption.quantity).toBe(1);
    expect(result.redemption.balanceAfter).toBe(150);
    expect(result.redemption.rewardName).toBe("Test Starbucks Coffee");

    const balance = await getBalance(userId);
    expect(balance.balance).toBe(150);

    const [debit] = await db
      .select()
      .from(ledgerEntries)
      .where(
        and(
          eq(ledgerEntries.userId, userId),
          eq(ledgerEntries.reason, "REDEMPTION"),
        ),
      )
      .limit(1);

    expect(debit?.type).toBe("DEBIT");
    expect(debit?.points).toBe(100);
    expect(debit?.redemptionId).toBe(result.redemption.id);
  });

  test("redeems multiple units when quantity > 1", async () => {
    await creditPoints(500);

    const result = await redeemReward({
      userId,
      rewardId: coffeeRewardId,
      quantity: 3,
    });

    expect(result.redemption.quantity).toBe(3);
    expect(result.redemption.pointsSpent).toBe(300);
    expect(result.redemption.balanceAfter).toBe(200);

    const balance = await getBalance(userId);
    expect(balance.balance).toBe(200);
  });

  test("fails quantity redeem when balance covers one but not all", async () => {
    await creditPoints(250);

    await expect(
      redeemReward({ userId, rewardId: coffeeRewardId, quantity: 3 }),
    ).rejects.toMatchObject({
      code: "INSUFFICIENT_BALANCE",
      statusCode: 409,
    });

    const balance = await getBalance(userId);
    expect(balance.balance).toBe(250);
  });

  test("fails without mutating balance when insufficient", async () => {
    await creditPoints(50);

    await expect(
      redeemReward({ userId, rewardId: coffeeRewardId }),
    ).rejects.toMatchObject({
      code: "INSUFFICIENT_BALANCE",
      statusCode: 409,
    } satisfies Partial<RedeemError>);

    const balance = await getBalance(userId);
    expect(balance.balance).toBe(50);

    const rows = await db
      .select()
      .from(redemptions)
      .where(eq(redemptions.userId, userId));
    expect(rows).toHaveLength(0);
  });

  test("prevents concurrent double-spend", async () => {
    await creditPoints(100);

    const [a, b] = await Promise.allSettled([
      redeemReward({ userId, rewardId: coffeeRewardId }),
      redeemReward({ userId, rewardId: coffeeRewardId }),
    ]);

    const fulfilled = [a, b].filter((r) => r.status === "fulfilled");
    const rejected = [a, b].filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toMatchObject({
      code: "INSUFFICIENT_BALANCE",
    });

    const balance = await getBalance(userId);
    expect(balance.balance).toBe(0);

    const rows = await db
      .select()
      .from(redemptions)
      .where(eq(redemptions.userId, userId));
    expect(rows).toHaveLength(1);
  });

  test("returns 404 for unknown reward", async () => {
    await creditPoints(1000);

    await expect(
      redeemReward({
        userId,
        rewardId: "00000000-0000-4000-8000-000000000000",
      }),
    ).rejects.toMatchObject({
      code: "REWARD_NOT_FOUND",
      statusCode: 404,
    });
  });

  test("expensive reward fails when balance is too low", async () => {
    await creditPoints(1000);

    await expect(
      redeemReward({ userId, rewardId: expensiveRewardId }),
    ).rejects.toMatchObject({
      code: "INSUFFICIENT_BALANCE",
    });
  });
});
