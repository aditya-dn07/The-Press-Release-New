import type { RequestHandler } from "express";
import type { z } from "zod";

/**
 * Parses req.body with a Zod schema and replaces it with the parsed value. A failure becomes a
 * VALIDATION_ERROR with per-field messages (see error.ts).
 */
export function validateBody<T extends z.ZodType>(schema: T): RequestHandler {
  return (req, _res, next) => {
    req.body = schema.parse(req.body ?? {});
    next();
  };
}
