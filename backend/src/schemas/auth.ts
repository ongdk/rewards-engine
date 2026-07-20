import { z } from "../lib/zod.js";

export const signupSchema = z
  .object({
    name: z.string().min(1).max(100),
    password: z.string().min(6).max(128),
  })
  .openapi("SignupRequest");

export const loginSchema = z
  .object({
    name: z.string().min(1),
    password: z.string().min(1),
  })
  .openapi("LoginRequest");
