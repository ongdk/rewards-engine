import { partnerIdSchema } from '../adapters/types.js';
import { z } from '../lib/zod.js';

export const partnerIdParamSchema = z
  .object({
    partnerId: partnerIdSchema.openapi({
      param: { name: 'partnerId', in: 'path' },
      example: 'trip-com',
      description: 'Partner identifier (`trip-com`, `uber`)',
    }),
  })
  .openapi('PartnerIdParams');

/**
 * Trip.com sends hotel/flight booking events with rigid field names.
 * Maps `HOTEL_BOOKING_CONFIRMED` / `FLIGHT_BOOKING_CONFIRMED` → purchase.
 */
export const tripComActivityPayloadSchema = z
  .object({
    booking_ref: z.string().min(1).openapi({ example: 'T12345678' }),
    member_code: z.string().min(1).openapi({ example: 'TC-88231' }),
    event_code: z
      .string()
      .min(1)
      .openapi({ example: 'HOTEL_BOOKING_CONFIRMED' }),
    timestamp: z.iso.datetime().openapi({ example: '2026-07-20T03:00:00Z' }),
    booking: z.object({
      total_amount: z.number().positive().openapi({ example: 450 }),
      currency: z.string().min(1).openapi({ example: 'USD' }),
      nights: z.number().int().positive().optional().openapi({ example: 3 }),
    }),
  })
  .openapi('TripComActivityPayload');

/**
 * Uber wraps ride/eats events in a flat envelope with unix `created` timestamp.
 */
export const uberActivityPayloadSchema = z
  .object({
    event_id: z.string().min(1).openapi({ example: 'evt_abc123' }),
    event_type: z
      .string()
      .min(1)
      .openapi({ example: 'rides.trip_completed' }),
    created: z.number().int().positive().openapi({ example: 1721444400 }),
    data: z.object({
      rider_id: z.string().min(1).openapi({ example: 'rider_789' }),
      fare: z.object({
        amount: z.number().int().nonnegative().openapi({ example: 2550 }),
        currency_code: z.string().min(1).openapi({ example: 'USD' }),
      }),
    }),
  })
  .openapi('UberActivityPayload');

export type TripComActivityPayload = z.infer<typeof tripComActivityPayloadSchema>;
export type UberActivityPayload = z.infer<typeof uberActivityPayloadSchema>;
