import { Router } from "express";

import * as rewardsController from "../controllers/rewards.js";
import * as usersController from "../controllers/users.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { redeemBodySchema } from "../schemas/rewards.js";

export const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.get("/balance", usersController.getBalance);
usersRouter.get("/transactions", usersController.getTransactions);
usersRouter.post(
  "/redemptions",
  validate(redeemBodySchema),
  rewardsController.redeem,
);
