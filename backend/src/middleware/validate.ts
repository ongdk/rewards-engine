import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

type RequestPart = "body" | "params";

export function validate<T = unknown>(
  schema: ZodType<T>,
  part: RequestPart = "body",
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.parse(req[part]);
    req[part] = parsed;
    next();
  };
}
