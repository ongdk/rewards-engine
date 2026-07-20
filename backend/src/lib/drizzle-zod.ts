import { createSchemaFactory } from "drizzle-zod";
import { z } from "./zod.js";

export const { createInsertSchema, createUpdateSchema, createSelectSchema } =
  createSchemaFactory({
    coerce: { date: true },
    zodInstance: z,
  });
