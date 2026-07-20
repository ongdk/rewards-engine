import "./models.js";

import { OpenApiGeneratorV3 } from "@asteasolutions/zod-to-openapi";
import { registerPaths } from "./paths.js";
import { registry } from "./registry.js";

registerPaths();

const port = process.env.PORT ?? "4001";

export const openApiSpec = new OpenApiGeneratorV3(
  registry.definitions,
).generateDocument({
  openapi: "3.0.3",
  info: {
    title: "Rewards Engine API",
    version: "1.0.0",
    description:
      "Partner activity webhooks → canonical model → idempotent points ledger.",
  },
  servers: [{ url: `http://localhost:${port}` }],
});
