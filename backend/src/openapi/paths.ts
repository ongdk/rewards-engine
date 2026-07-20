import {
  tripComActivityPayloadSchema,
  uberActivityPayloadSchema,
  partnerIdParamSchema,
} from "../schemas/webhooks.js";
import { loginSchema, signupSchema } from "../schemas/auth.js";
import { redeemBodySchema } from "../schemas/rewards.js";
import { transactionsQuerySchema } from "../schemas/users.js";
import { z } from "../lib/zod.js";
import {
  activityWebhookResponseSchema,
  apiErrorSchema,
  authResponseSchema,
  balanceResponseSchema,
  healthResponseSchema,
  partnersListResponseSchema,
  redeemResultSchema,
  rewardsListResponseSchema,
  transactionsResponseSchema,
} from "./models.js";
import { registry } from "./registry.js";

const bearerAuth = registry.registerComponent("securitySchemes", "bearerAuth", {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT",
});

export function registerPaths(): void {
  registry.registerPath({
    method: "post",
    path: "/auth/signup",
    tags: ["Auth"],
    summary: "Sign up a new user",
    request: {
      body: {
        content: {
          "application/json": { schema: signupSchema },
        },
      },
    },
    responses: {
      201: {
        description: "User created",
        content: {
          "application/json": { schema: authResponseSchema },
        },
      },
      409: {
        description: "Username already taken",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/auth/login",
    tags: ["Auth"],
    summary: "Login",
    request: {
      body: {
        content: {
          "application/json": { schema: loginSchema },
        },
      },
    },
    responses: {
      200: {
        description: "Login successful",
        content: {
          "application/json": { schema: authResponseSchema },
        },
      },
      401: {
        description: "Invalid credentials",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/users/balance",
    tags: ["Users"],
    summary: "Get points balance",
    description:
      "Returns the authenticated user's balance (Σ credits − Σ debits). Requires Bearer JWT.",
    security: [{ [bearerAuth.name]: [] }],
    responses: {
      200: {
        description: "Current balance",
        content: {
          "application/json": { schema: balanceResponseSchema },
        },
      },
      401: {
        description: "Authentication required or invalid token",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/users/transactions",
    tags: ["Users"],
    summary: "Get transaction history",
    description:
      "Newest-first ledger history for the authenticated user. Activity credits include partner when available. Requires Bearer JWT.",
    security: [{ [bearerAuth.name]: [] }],
    request: {
      query: transactionsQuerySchema,
    },
    responses: {
      200: {
        description: "Transaction history",
        content: {
          "application/json": { schema: transactionsResponseSchema },
        },
      },
      401: {
        description: "Authentication required or invalid token",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/rewards",
    tags: ["Rewards"],
    summary: "List reward catalog",
    description:
      "Active redeemable rewards (Starbucks vouchers and partner credits). No auth required.",
    responses: {
      200: {
        description: "Reward catalog",
        content: {
          "application/json": { schema: rewardsListResponseSchema },
        },
      },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/users/redemptions",
    tags: ["Rewards"],
    summary: "Redeem a reward",
    description:
      "Debits points for a catalog reward when balance ≥ cost × quantity. Concurrent redeems are serialized per user. Requires Bearer JWT.",
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: {
        content: {
          "application/json": { schema: redeemBodySchema },
        },
      },
    },
    responses: {
      201: {
        description: "Redemption completed",
        content: {
          "application/json": { schema: redeemResultSchema },
        },
      },
      401: {
        description: "Authentication required or invalid token",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
      404: {
        description: "Reward not found or inactive",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
      409: {
        description: "Insufficient balance",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/health",
    tags: ["System"],
    summary: "Health check",
    responses: {
      200: {
        description: "Service is healthy",
        content: {
          "application/json": { schema: healthResponseSchema },
        },
      },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/webhooks/partners",
    tags: ["Webhooks"],
    summary: "List registered partner adapters",
    responses: {
      200: {
        description: "Partner ids with activity webhook adapters",
        content: {
          "application/json": { schema: partnersListResponseSchema },
        },
      },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/webhooks/partners/{partnerId}/activity",
    tags: ["Webhooks"],
    summary: "Ingest partner activity",
    description:
      "Single ingestion endpoint — routes by `partnerId` to the matching adapter, which normalizes the payload into canonical activities. Idempotent on `(partnerId, idempotencyKey)`.",
    request: {
      params: partnerIdParamSchema,
      body: {
        content: {
          "application/json": {
            schema: z.union([
              tripComActivityPayloadSchema,
              uberActivityPayloadSchema,
            ]),
          },
        },
      },
    },
    responses: {
      201: {
        description: "At least one activity credited",
        content: {
          "application/json": { schema: activityWebhookResponseSchema },
        },
      },
      200: {
        description: "Duplicate — no new credits",
        content: {
          "application/json": { schema: activityWebhookResponseSchema },
        },
      },
      400: {
        description: "Invalid payload or adapter parse error",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
      404: {
        description: "Unknown partner or unmapped external user",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
      422: {
        description: "Unknown activity type or zero points",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
      500: {
        description: "Internal server error",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/webhooks/partners/trip-com/activity",
    tags: ["Webhooks"],
    summary: "Ingest Trip.com activity",
    description:
      "Trip.com hotel/flight booking webhooks. Resolves `member_code` via `partner_user_maps`. Idempotent on `(partnerId, idempotencyKey)`.",
    request: {
      body: {
        content: {
          "application/json": { schema: tripComActivityPayloadSchema },
        },
      },
    },
    responses: {
      201: {
        description: "Activity credited",
        content: {
          "application/json": { schema: activityWebhookResponseSchema },
        },
      },
      200: {
        description: "Duplicate — no new credit",
        content: {
          "application/json": { schema: activityWebhookResponseSchema },
        },
      },
      400: {
        description: "Invalid Trip.com payload or unknown event code",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
      404: {
        description: "No user mapped for external id",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
      422: {
        description: "Unknown activity type or zero points",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
      500: {
        description: "Internal server error",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/webhooks/partners/uber/activity",
    tags: ["Webhooks"],
    summary: "Ingest Uber activity",
    description:
      "Uber ride/eats completion webhooks. Resolves `data.rider_id` via `partner_user_maps`. Idempotent on `(partnerId, idempotencyKey)`.",
    request: {
      body: {
        content: {
          "application/json": { schema: uberActivityPayloadSchema },
        },
      },
    },
    responses: {
      201: {
        description: "Activity credited",
        content: {
          "application/json": { schema: activityWebhookResponseSchema },
        },
      },
      200: {
        description: "Duplicate — no new credit",
        content: {
          "application/json": { schema: activityWebhookResponseSchema },
        },
      },
      400: {
        description: "Invalid Uber payload or unknown event type",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
      404: {
        description: "No user mapped for external id",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
      422: {
        description: "Unknown activity type or zero points",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
      500: {
        description: "Internal server error",
        content: {
          "application/json": { schema: apiErrorSchema },
        },
      },
    },
  });
}
