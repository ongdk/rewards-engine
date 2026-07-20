import type { Request, Response } from "express";

import { AuthenticationRequiredError } from "../lib/errors.js";
import { redeemBodySchema } from "../schemas/rewards.js";
import * as redeemService from "../services/redeem.js";

function requireUser(req: Request): { id: string; name: string } {
  if (!req.user) {
    throw new AuthenticationRequiredError();
  }
  return req.user;
}

export async function listRewards(
  _req: Request,
  res: Response,
): Promise<void> {
  const rewards = await redeemService.listRewards();
  res.json({ rewards });
}

export async function redeem(req: Request, res: Response): Promise<void> {
  const user = requireUser(req);
  const body = redeemBodySchema.parse(req.body);
  const result = await redeemService.redeemReward({
    userId: user.id,
    rewardId: body.rewardId,
    quantity: body.quantity,
  });

  res.status(201).json(result);
}
