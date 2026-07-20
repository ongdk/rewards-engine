import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from '@jest/globals';
import type { CanonicalActivity, PartnerId } from '../adapters/types.js';
import { AdapterParseError } from '../adapters/types.js';
import { db, pool } from '../db/index.js';
import { activityEvents, ledgerEntries, partnerUserMaps, users } from '../db/schema.js';
import { hashPassword } from '../lib/password.js';
import { creditPoints } from './credit.js';

const EXTERNAL_USER_ID = 'rider_test_credit';
const PARTNER_ID = 'uber';

/** Points: uber purchase floor(1000/100) = 10 (HKD 10 → 10 pts) */
const POINTS = 10;

const purchaseActivity = {
  partnerId: PARTNER_ID,
  idempotencyKey: 'evt_credit_test',
  externalUserId: EXTERNAL_USER_ID,
  activityType: 'purchase',
  occurredAt: '2026-07-20T10:00:00.000Z',
  metadata: {
    amountCents: 1000,
    currency: 'HKD',
  },
} satisfies CanonicalActivity;

let userId: string;

beforeAll(async () => {
  const passwordHash = await hashPassword('password');

  const [existing] = await db.select().from(users).where(eq(users.name, 'credit-test-user')).limit(1);

  if (existing) {
    userId = existing.id;
  } else {
    const [inserted] = await db.insert(users).values({ name: 'credit-test-user', passwordHash }).returning();
    userId = inserted.id;
  }

  const [mapping] = await db
    .select()
    .from(partnerUserMaps)
    .where(and(eq(partnerUserMaps.partnerId, PARTNER_ID), eq(partnerUserMaps.externalUserId, EXTERNAL_USER_ID)))
    .limit(1);

  if (!mapping) {
    await db.insert(partnerUserMaps).values({
      partnerId: PARTNER_ID,
      externalUserId: EXTERNAL_USER_ID,
      userId,
    });
  }
});

beforeEach(async () => {
  await db.delete(ledgerEntries);
  await db.delete(activityEvents);
});

afterAll(async () => {
  await pool.end();
});

describe('creditPoints', () => {
  test('credits points and persists activity + ledger rows', async () => {
    const rawPayload = { event_id: 'evt_credit_test' };

    const result = await creditPoints(purchaseActivity, rawPayload);

    expect(result.status).toBe('credited');
    expect(result.activity).toMatchObject({
      partnerId: PARTNER_ID,
      idempotencyKey: 'evt_credit_test',
      userId,
      activityType: 'purchase',
      pointsAwarded: POINTS,
    });
    expect(new Date(result.activity.occurredAt).toISOString()).toBe('2026-07-20T10:00:00.000Z');

    const [event] = await db
      .select()
      .from(activityEvents)
      .where(and(eq(activityEvents.partnerId, PARTNER_ID), eq(activityEvents.idempotencyKey, 'evt_credit_test')));
    expect(event).toMatchObject({
      userId,
      pointsAwarded: POINTS,
      activityType: 'purchase',
      rawPayload,
    });

    const [ledger] = await db
      .select()
      .from(ledgerEntries)
      .where(eq(ledgerEntries.activityEventId, event.id));
    expect(ledger).toMatchObject({
      userId,
      type: 'CREDIT',
      points: POINTS,
      reason: 'ACTIVITY',
      activityEventId: event.id,
    });
  });

  test('returns duplicate when activity already exists', async () => {
    const first = await creditPoints(purchaseActivity, { n: 1 });
    expect(first.status).toBe('credited');

    const second = await creditPoints(purchaseActivity, { n: 2 });
    expect(second.status).toBe('duplicate');
    expect(second.activity).toEqual(first.activity);

    const events = await db
      .select()
      .from(activityEvents)
      .where(and(eq(activityEvents.partnerId, PARTNER_ID), eq(activityEvents.idempotencyKey, 'evt_credit_test')));
    expect(events).toHaveLength(1);

    const ledgers = await db.select().from(ledgerEntries).where(eq(ledgerEntries.activityEventId, events[0].id));
    expect(ledgers).toHaveLength(1);
  });

  test('returns duplicate when concurrent inserts race on the unique index', async () => {
    const [a, b] = await Promise.all([
      creditPoints(purchaseActivity, { race: 'a' }),
      creditPoints(purchaseActivity, { race: 'b' }),
    ]);

    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual(['credited', 'duplicate']);
    expect(a.activity.pointsAwarded).toBe(POINTS);
    expect(b.activity.pointsAwarded).toBe(POINTS);
    expect(a.activity.userId).toBe(userId);
    expect(b.activity.userId).toBe(userId);

    const events = await db.select().from(activityEvents);
    expect(events).toHaveLength(1);

    const ledgers = await db.select().from(ledgerEntries);
    expect(ledgers).toHaveLength(1);
  });

  test('rejects invalid canonical activity', async () => {
    await expect(
      creditPoints(
        {
          ...purchaseActivity,
          occurredAt: 'not-a-date',
        } as CanonicalActivity,
        {},
      ),
    ).rejects.toBeInstanceOf(AdapterParseError);
  });

  test('throws when partner user mapping is missing', async () => {
    await expect(
      creditPoints(
        {
          ...purchaseActivity,
          externalUserId: 'rider_does_not_exist',
        },
        {},
      ),
    ).rejects.toMatchObject({
      statusCode: 404,
      code: 'UNKNOWN_EXTERNAL_USER',
    });
  });

  test('rejects unknown partnerId', async () => {
    await expect(
      creditPoints(
        {
          ...purchaseActivity,
          partnerId: 'unknown-partner' as PartnerId,
        } as CanonicalActivity,
        {},
      ),
    ).rejects.toBeInstanceOf(AdapterParseError);
  });
});
