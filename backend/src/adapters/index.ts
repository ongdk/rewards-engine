import { TripComAdapter } from "./trip-com.js";
import { UberAdapter } from "./uber.js";
import type { PartnerAdapter, PartnerId } from "./types.js";

export {
  AdapterParseError,
  activityMetadataSchema,
  activityTypeSchema,
  canonicalActivitySchema,
  partnerIdSchema,
  purchaseMetadataSchema,
} from "./types.js";
export type {
  ActivityMetadata,
  ActivityType,
  CanonicalActivity,
  PartnerAdapter,
  PartnerId,
} from "./types.js";

const adapters: PartnerAdapter[] = [new TripComAdapter(), new UberAdapter()];

const byPartnerId = new Map<PartnerId, PartnerAdapter>(
  adapters.map((a) => [a.partnerId, a]),
);

export function getAdapter(partnerId: string): PartnerAdapter | undefined {
  return byPartnerId.get(partnerId as PartnerId);
}

export function listPartnerIds(): PartnerId[] {
  return [...byPartnerId.keys()];
}
