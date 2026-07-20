import type { Request, Response } from "express";

import { AuthenticationRequiredError } from "../lib/errors.js";
import { transactionsQuerySchema } from "../schemas/users.js";
import * as ledgerService from "../services/ledger.js";

function requireUser(req: Request): { id: string; name: string } {
  if (!req.user) {
    throw new AuthenticationRequiredError();
  }
  return req.user;
}

export async function getBalance(req: Request, res: Response): Promise<void> {
  const user = requireUser(req);
  const result = await ledgerService.getBalance(user.id);
  res.json(result);
}

export async function getTransactions(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const query = transactionsQuerySchema.parse(req.query);
  const result = await ledgerService.getTransactions(user.id, query);
  res.json(result);
}
