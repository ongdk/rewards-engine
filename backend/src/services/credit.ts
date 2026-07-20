import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { AdapterParseError, canonicalActivitySchema, type CanonicalActivity } from '../adapters/types.js';
import { db } from '../db/index.js';
import { activityEvents, ledgerEntries, partnerUserMaps } from '../db/schema.js';
import { AppError } from '../lib/errors.js';
import { isUniqueViolation } from '../lib/pg-errors.js';
import { calculatePoints } from './points.js';

export class CreditError extends AppError {
  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(statusCode, message, code, details);
  }
}

export type CreditResult = {
  status: 'credited' | 'duplicate';
  activity: {
    partnerId: string;
    idempotencyKey: string;
    userId: string;
    activityType: string;
    pointsAwarded: number;
    occurredAt: string;
  };
};

function validateCanonical(activity: CanonicalActivity): CanonicalActivity {
  const parsed = canonicalActivitySchema.safeParse(activity);
  if (!parsed.success) {
    throw new AdapterParseError('Invalid canonical activity', z.flattenError(parsed.error));
  }
  return parsed.data;
}

/** Resolve partner external user id → our user id via partner_user_maps. */
async function resolveUserId(activity: CanonicalActivity): Promise<string> {
  const [mapping] = await db
    .select()
    .from(partnerUserMaps)
    .where(
      and(
        eq(partnerUserMaps.partnerId, activity.partnerId),
        eq(partnerUserMaps.externalUserId, activity.externalUserId),
      ),
    )
    .limit(1);

  if (!mapping) {
    throw new CreditError(
      404,
      'UNKNOWN_EXTERNAL_USER',
      `No user mapped for partner ${activity.partnerId} external id ${activity.externalUserId}`,
      {
        partnerId: activity.partnerId,
        externalUserId: activity.externalUserId,
      },
    );
  }

  return mapping.userId;
}

async function findExisting(partnerId: string, idempotencyKey: string): Promise<CreditResult | null> {
  const [row] = await db
    .select()
    .from(activityEvents)
    .where(and(eq(activityEvents.partnerId, partnerId), eq(activityEvents.idempotencyKey, idempotencyKey)))
    .limit(1);

  if (!row) return null;
  return toCreditResult('duplicate', row);
}

function toCreditResult(
  status: CreditResult['status'],
  row: {
    partnerId: string;
    idempotencyKey: string;
    userId: string;
    activityType: string;
    pointsAwarded: number;
    occurredAt: string;
  },
): CreditResult {
  return {
    status,
    activity: {
      partnerId: row.partnerId,
      idempotencyKey: row.idempotencyKey,
      userId: row.userId,
      activityType: row.activityType,
      pointsAwarded: row.pointsAwarded,
      occurredAt: row.occurredAt,
    },
  };
}

/**
 * Shared credit path: validate → resolve user → idempotency → points → ledger.
 * Idempotent on (partnerId, idempotencyKey).
 */
export async function creditPoints(activityInput: CanonicalActivity, rawPayload: unknown): Promise<CreditResult> {
  const activity = validateCanonical(activityInput);

  const existing = await findExisting(activity.partnerId, activity.idempotencyKey);
  if (existing) {
    return existing;
  }

  const userId = await resolveUserId(activity);

  const pointsAwarded = calculatePoints(activity);
  if (pointsAwarded <= 0) {
    throw new CreditError(422, 'ZERO_POINTS', 'Resolved points award must be positive', { pointsAwarded });
  }

  try {
    const inserted = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(activityEvents)
        .values({
          partnerId: activity.partnerId,
          idempotencyKey: activity.idempotencyKey,
          userId,
          activityType: activity.activityType,
          pointsAwarded,
          occurredAt: activity.occurredAt,
          rawPayload,
          canonicalPayload: activity,
        })
        .returning();

      await tx.insert(ledgerEntries).values({
        userId,
        type: 'CREDIT',
        points: pointsAwarded,
        reason: 'ACTIVITY',
        activityEventId: row.id,
      });

      return row;
    });

    return toCreditResult('credited', inserted);
  } catch (err) {
    if (isUniqueViolation(err, 'activity_events_partner_idempotency_uidx')) {
      const dup = await findExisting(activity.partnerId, activity.idempotencyKey);
      if (dup) return dup;
    }

    throw err;
  }
}
