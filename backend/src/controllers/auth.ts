import type { Request, Response } from "express";

import type { z } from "../lib/zod.js";
import { loginSchema, signupSchema } from "../schemas/auth.js";
import * as authService from "../services/auth.js";

type SignupBody = z.infer<typeof signupSchema>;
type LoginBody = z.infer<typeof loginSchema>;

export async function signup(
  req: Request<unknown, unknown, SignupBody>,
  res: Response,
): Promise<void> {
  const result = await authService.signup(req.body);
  res.status(201).json(result);
}

export async function login(
  req: Request<unknown, unknown, LoginBody>,
  res: Response,
): Promise<void> {
  const result = await authService.login(req.body);
  res.json(result);
}
