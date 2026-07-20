import { z } from 'zod';
import { tripComActivityPayloadSchema, type TripComActivityPayload } from '../schemas/webhooks.js';
import { ActivityType, AdapterParseError, type CanonicalActivity, type PartnerAdapter } from './types.js';

/** Map Trip.com event codes → canonical activity types. */
const TRIP_COM_EVENT_MAP: Partial<Record<string, ActivityType>> = {
  HOTEL_BOOKING_CONFIRMED: 'purchase',
  FLIGHT_BOOKING_CONFIRMED: 'purchase',
};

export class TripComAdapter implements PartnerAdapter {
  readonly partnerId = 'trip-com';

  parse(raw: unknown): CanonicalActivity[] {
    const result = tripComActivityPayloadSchema.safeParse(raw);
    if (!result.success) {
      throw new AdapterParseError('Invalid Trip.com partner payload', z.flattenError(result.error));
    }

    const p: TripComActivityPayload = result.data;
    const activityType = TRIP_COM_EVENT_MAP[p.event_code];
    if (!activityType) {
      throw new AdapterParseError(`Unknown Trip.com event code: ${p.event_code}`, {
        knownCodes: Object.keys(TRIP_COM_EVENT_MAP),
      });
    }

    const amountCents = Math.round(p.booking.total_amount * 100);

    return [
      {
        partnerId: this.partnerId,
        idempotencyKey: p.booking_ref,
        externalUserId: p.member_code,
        activityType,
        occurredAt: p.timestamp,
        metadata: {
          amountCents,
          currency: p.booking.currency,
        },
      },
    ];
  }
}
