import { z } from "../lib/zod.js";

export const transactionsQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(50),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .openapi("TransactionsQuery");
