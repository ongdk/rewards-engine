import { z } from 'zod';
import { uberActivityPayloadSchema, type UberActivityPayload } from '../schemas/webhooks.js';
import { ActivityType, AdapterParseError, type CanonicalActivity, type PartnerAdapter } from './types.js';

/** Map Uber event types → canonical activity types. */
const UBER_EVENT_MAP: Partial<Record<string, ActivityType>> = {
  'rides.trip_completed': 'purchase',
  'eats.order_completed': 'purchase',
};

export class UberAdapter implements PartnerAdapter {
  readonly partnerId = 'uber';

  parse(raw: unknown): CanonicalActivity[] {
    const result = uberActivityPayloadSchema.safeParse(raw);
    if (!result.success) {
      throw new AdapterParseError('Invalid Uber partner payload', z.flattenError(result.error));
    }

    const p: UberActivityPayload = result.data;
    const activityType = UBER_EVENT_MAP[p.event_type];
    if (!activityType) {
      throw new AdapterParseError(`Unknown Uber event type: ${p.event_type}`, {
        knownTypes: Object.keys(UBER_EVENT_MAP),
      });
    }

    return [
      {
        partnerId: this.partnerId,
        idempotencyKey: p.event_id,
        externalUserId: p.data.rider_id,
        activityType,
        occurredAt: new Date(p.created * 1000).toISOString(),
        metadata: {
          amountCents: p.data.fare.amount,
          currency: p.data.fare.currency_code,
        },
      },
    ];
  }
}
