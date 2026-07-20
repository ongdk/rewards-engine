import express from "express";
import swaggerUi from "swagger-ui-express";
import { errorHandler } from "./middleware/errorHandler.js";
import { openApiSpec } from "./openapi/spec.js";
import { authRouter } from "./routes/auth.js";
import { rewardsRouter } from "./routes/rewards.js";
import { usersRouter } from "./routes/users.js";
import { webhooksRouter } from "./routes/webhooks.js";

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/openapi.json", (_req, res) => {
    res.json(openApiSpec);
  });

  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.use("/auth", authRouter);
  app.use("/users", usersRouter);
  app.use("/rewards", rewardsRouter);
  app.use("/webhooks", webhooksRouter);
  app.use(errorHandler);

  return app;
}
