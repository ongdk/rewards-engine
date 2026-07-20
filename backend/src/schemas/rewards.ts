import { z } from "../lib/zod.js";

export const redeemBodySchema = z
  .object({
    rewardId: z.uuid(),
    quantity: z.number().int().min(1).max(100).default(1),
  })
  .openapi("RedeemBody");
