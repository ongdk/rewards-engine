import { Router } from "express";

import * as authController from "../controllers/auth.js";
import { validate } from "../middleware/validate.js";
import { loginSchema, signupSchema } from "../schemas/auth.js";

export const authRouter = Router();

authRouter.post("/signup", validate(signupSchema), authController.signup);
authRouter.post("/login", validate(loginSchema), authController.login);
