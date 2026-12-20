import type { RequestHandler } from "express";
import { prisma } from "../db/prisma.js";
import type { Role } from "../generated/prisma/client.js";
import {
  SESSION_COOKIE,
  authUserSelect,
  clearSessionCookieOptions,
  toAuthUser,
  verifySession,
} from "../services/auth.service.js";
import { AppError } from "./error.js";

/**
 * Runs on every request. Verifies the session cookie and loads the user from the database,
 * so role changes and deletions apply immediately (TRD 7.1).
 */
export const loadUser: RequestHandler = async (req, res, next) => {
  req.user = null;
  const token: string | undefined = req.cookies?.[SESSION_COOKIE];
  const userId = verifySession(token);
  if (userId) {
    const row = await prisma.user.findUnique({ where: { id: userId }, select: authUserSelect });
    if (row) req.user = toAuthUser(row);
  }
  // A cookie that no longer maps to a user is removed so the browser stops sending it.
  if (token && !req.user) res.clearCookie(SESSION_COOKIE, clearSessionCookieOptions);
  next();
};

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.user) return next(new AppError(401, "UNAUTHENTICATED", "Please log in to continue"));
  next();
};

export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(new AppError(401, "UNAUTHENTICATED", "Please log in to continue"));
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, "FORBIDDEN", "You do not have access to this page"));
    }
    next();
  };
}
