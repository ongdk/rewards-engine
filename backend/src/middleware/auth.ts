import type { NextFunction, Request, Response } from "express";

import { AuthenticationRequiredError } from "../lib/errors.js";
import { verifyToken } from "../lib/jwt.js";

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw new AuthenticationRequiredError();
  }

  const token = header.slice(7);
  const payload = verifyToken(token);

  req.user = { id: payload.sub, name: payload.name };
  next();
}
