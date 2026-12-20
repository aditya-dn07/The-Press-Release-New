import type { RequestHandler } from "express";
import { env } from "../config/env.js";
import { AppError } from "./error.js";

const STATE_CHANGING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** In development, localhost and 127.0.0.1 are the same machine, so both spellings are allowed. */
function allowedOrigins(): Set<string> {
  const origins = new Set([new URL(env.FRONTEND_URL).origin]);
  if (env.NODE_ENV !== "production") {
    const url = new URL(env.FRONTEND_URL);
    const twin =
      url.hostname === "localhost"
        ? "127.0.0.1"
        : url.hostname === "127.0.0.1"
          ? "localhost"
          : null;
    if (twin) {
      url.hostname = twin;
      origins.add(url.origin);
    }
  }
  return origins;
}

const ALLOWED = allowedOrigins();

/**
 * CSRF protection (TRD 7.4): together with SameSite=Lax cookies, reject state-changing requests
 * whose Origin header is present and is not the frontend. Requests without Origin (server-side
 * calls, curl) are allowed; they cannot carry a victim's cookies.
 */
export const checkOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.get("origin");
  if (STATE_CHANGING.has(req.method) && origin && !ALLOWED.has(origin)) {
    return next(new AppError(403, "BAD_ORIGIN", "Request blocked: it did not come from this site"));
  }
  next();
};

export const isAllowedOrigin = (origin: string) => ALLOWED.has(origin);
