import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const ledgerEntryTypeEnum = pgEnum("ledger_entry_type", [
  "CREDIT",
  "DEBIT",
]);

export const ledgerEntryReasonEnum = pgEnum("ledger_entry_reason", [
  "ACTIVITY",
  "REDEMPTION",
  "ADJUSTMENT",
]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .notNull()
    .default(sql`now()`),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .notNull()
    .default(sql`now()`),
});

/** Maps partner-scoped external user ids → our user ids (e.g. Trip.com, Uber). */
export const partnerUserMaps = pgTable(
  "partner_user_maps",
  {
    id: serial("id").primaryKey(),
    partnerId: text("partner_id").notNull(),
    externalUserId: text("external_user_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex("partner_user_maps_partner_external_uidx").on(
      t.partnerId,
      t.externalUserId,
    ),
  ],
);

export const activityEvents = pgTable(
  "activity_events",
  {
    id: serial("id").primaryKey(),
    partnerId: text("partner_id").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    activityType: text("activity_type").notNull(),
    pointsAwarded: integer("points_awarded").notNull(),
    occurredAt: timestamp("occurred_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    rawPayload: jsonb("raw_payload").notNull(),
    canonicalPayload: jsonb("canonical_payload"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex("activity_events_partner_idempotency_uidx").on(
      t.partnerId,
      t.idempotencyKey,
    ),
  ],
);

/** Catalog of redeemable rewards (mock vouchers / partner credits — no fulfillment). */
export const rewards = pgTable(
  "rewards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull().unique(),
    description: text("description"),
    costPoints: integer("cost_points").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [check("rewards_cost_points_positive", sql`${t.costPoints} > 0`)],
);

export const redemptions = pgTable(
  "redemptions",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    rewardId: uuid("reward_id")
      .notNull()
      .references(() => rewards.id),
    quantity: integer("quantity").notNull().default(1),
    pointsSpent: integer("points_spent").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    check("redemptions_quantity_positive", sql`${t.quantity} > 0`),
    check("redemptions_points_spent_positive", sql`${t.pointsSpent} > 0`),
    index("redemptions_user_created_idx").on(t.userId, t.createdAt),
  ],
);

export const ledgerEntries = pgTable(
  "ledger_entries",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    type: ledgerEntryTypeEnum("type").notNull(),
    points: integer("points").notNull(),
    reason: ledgerEntryReasonEnum("reason").notNull(),
    /** Set when reason = ACTIVITY; null for redemptions/adjustments. */
    activityEventId: integer("activity_event_id").references(
      () => activityEvents.id,
    ),
    /** Set when reason = REDEMPTION; null for activity/adjustments. */
    redemptionId: integer("redemption_id").references(() => redemptions.id),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    // One ledger credit per activity (NULLs allowed for non-ACTIVITY reasons)
    uniqueIndex("ledger_entries_activity_event_uidx").on(t.activityEventId),
    // One ledger debit per redemption
    uniqueIndex("ledger_entries_redemption_uidx").on(t.redemptionId),
    // Ledger history: WHERE user_id = ? ORDER BY created_at DESC
    index("ledger_entries_user_created_idx").on(t.userId, t.createdAt),
    check("ledger_entries_points_positive", sql`${t.points} > 0`),
  ],
);

export type User = typeof users.$inferSelect;
export type ActivityEvent = typeof activityEvents.$inferSelect;
export type Reward = typeof rewards.$inferSelect;
export type Redemption = typeof redemptions.$inferSelect;
export type LedgerEntry = typeof ledgerEntries.$inferSelect;
