import type { Request } from "express";
import { ipKeyGenerator, rateLimit, type Options } from "express-rate-limit";
import { env } from "../config/env.js";
import { UPLOADS_PER_HOUR } from "../config/limits.js";
import { AppError } from "./error.js";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/** "Too many attempts. Please wait 12 minutes and try again." */
export function rateLimitMessage(seconds: number) {
  const minutes = Math.ceil(seconds / 60);
  const wait =
    seconds < 60
      ? "a minute"
      : minutes < 60
        ? `${minutes} ${minutes === 1 ? "minute" : "minutes"}`
        : `${Math.ceil(minutes / 60)} ${Math.ceil(minutes / 60) === 1 ? "hour" : "hours"}`;
  return `Too many attempts. Please wait ${wait} and try again.`;
}

function limiter(windowMs: number, limit: number, keyBy: "ip" | "email" | "user" = "ip") {
  const options: Partial<Options> = {
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    // Automated tests exercise these routes many times; limits are tested separately.
    skip: () => env.NODE_ENV === "test",
    handler: (req, res, next) => {
      const info = (req as Request & { rateLimit?: { resetTime?: Date } }).rateLimit;
      const reset = info?.resetTime?.getTime();
      const seconds = reset ? Math.max(1, Math.ceil((reset - Date.now()) / 1000)) : 60;
      res.setHeader("Retry-After", String(seconds));
      next(new AppError(429, "RATE_LIMITED", rateLimitMessage(seconds)));
    },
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
  // Per IP from LOGIN_LIMIT_PER_IP (10 unless a local test run raises it); per email always 10.
  login: [limiter(15 * MINUTE, env.LOGIN_LIMIT_PER_IP), limiter(15 * MINUTE, 10, "email")],
  // The admin portal is stricter (PRD 4.1), on top of the general login limits.
  adminLogin: [limiter(15 * MINUTE, 5), limiter(15 * MINUTE, 5, "email")],
  register: limiter(HOUR, 5),
  forgotPassword: [limiter(HOUR, 5), limiter(HOUR, 5, "email")],
  resendVerification: limiter(HOUR, 5),
  upload: limiter(HOUR, UPLOADS_PER_HOUR, "user"),
  contact: limiter(HOUR, 5),
};
