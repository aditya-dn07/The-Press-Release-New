import type { Request } from "express";
import { ipKeyGenerator, rateLimit, type Options } from "express-rate-limit";
import { env } from "../config/env.js";
import { UPLOADS_PER_HOUR } from "../config/limits.js";
import { AppError } from "./error.js";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

function limiter(windowMs: number, limit: number, keyBy: "ip" | "email" | "user" = "ip") {
  const options: Partial<Options> = {
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    // Automated tests exercise these routes many times; limits are tested separately.
    skip: () => env.NODE_ENV === "test",
    handler: (_req, _res, next) =>
      next(
        new AppError(429, "RATE_LIMITED", "Too many attempts. Please wait a while and try again."),
      ),
  };
  if (keyBy === "user") {
    options.keyGenerator = (req: Request) =>
      req.user ? `user:${req.user.id}` : ipKeyGenerator(req.ip ?? "");
  }
  if (keyBy === "email") {
    options.keyGenerator = (req: Request) => {
      const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
      return email ? `email:${email}` : ipKeyGenerator(req.ip ?? "");
    };
  }
  return rateLimit(options);
}

// TRD 7.4: per IP, plus per email where relevant.
export const rateLimits = {
  general: limiter(MINUTE, 300),
  login: [limiter(15 * MINUTE, 10), limiter(15 * MINUTE, 10, "email")],
  // The admin portal is stricter (PRD 4.1), on top of the general login limits.
  adminLogin: [limiter(15 * MINUTE, 5), limiter(15 * MINUTE, 5, "email")],
  register: limiter(HOUR, 5),
  forgotPassword: [limiter(HOUR, 5), limiter(HOUR, 5, "email")],
  resendVerification: limiter(HOUR, 5),
  upload: limiter(HOUR, UPLOADS_PER_HOUR, "user"),
  contact: limiter(HOUR, 5),
};
