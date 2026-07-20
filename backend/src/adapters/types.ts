import { z } from 'zod';
import { AppError } from '../lib/errors.js';

export const partnerIdSchema = z.enum(['trip-com', 'uber']);

export type PartnerId = z.infer<typeof partnerIdSchema>;

export const activityTypeSchema = z.enum(['signup', 'referral', 'purchase']);

export type ActivityType = z.infer<typeof activityTypeSchema>;

export const purchaseMetadataSchema = z.object({
  amountCents: z.number().int().nonnegative(),
  currency: z.string().min(1),
});

export const activityMetadataSchema = z.union([purchaseMetadataSchema, z.object({})]);

export type ActivityMetadata = z.infer<typeof activityMetadataSchema>;

/** Internal activity shape consumed by the shared credit path. */
export const canonicalActivitySchema = z.object({
  partnerId: partnerIdSchema,
  idempotencyKey: z.string().min(1),
  /** Partner-scoped external user id; resolved via partner_user_maps. */
  externalUserId: z.string().min(1),
  activityType: activityTypeSchema,
  occurredAt: z.iso.datetime(),
  metadata: activityMetadataSchema.default({}),
});

export type CanonicalActivity = z.infer<typeof canonicalActivitySchema>;

export class AdapterParseError extends AppError {
  constructor(message: string, details?: unknown) {
    super(400, message, 'ADAPTER_PARSE_ERROR', details);
  }
}

export interface PartnerAdapter {
  readonly partnerId: PartnerId;
  /** Parse & normalize raw partner payload → one or more canonical activities. */
  parse(raw: unknown): CanonicalActivity[];
}
