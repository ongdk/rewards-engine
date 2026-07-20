import { Router } from "express";

import * as rewardsController from "../controllers/rewards.js";

export const rewardsRouter = Router();

rewardsRouter.get("/", rewardsController.listRewards);
