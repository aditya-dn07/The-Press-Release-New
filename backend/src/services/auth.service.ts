import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { BCRYPT_COST, SESSION_DAYS } from "../config/limits.js";
import { prisma } from "../db/prisma.js";
import type { Prisma, TokenType } from "../generated/prisma/client.js";

export const SESSION_COOKIE = "tpr_session";

// ── Passwords ────────────────────────────────────────────────────────────────

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_COST);
export const checkPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

// Compared against when the email is unknown, so login takes the same time either way.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password-just-for-timing", BCRYPT_COST);
export const checkDummyPassword = (password: string) => bcrypt.compare(password, DUMMY_HASH);

// ── Session JWT ──────────────────────────────────────────────────────────────

export function signSession(userId: string): string {
  return jwt.sign({}, env.JWT_SECRET, {
    algorithm: "HS256",
    subject: userId,
    expiresIn: `${SESSION_DAYS}d`,
  });
}

/** Returns the user id, or null if the token is missing, invalid or expired. */
export function verifySession(token: string | undefined): string | null {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
    return typeof payload === "object" && typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

/** Attributes used to clear the cookie: must match the ones it was set with (minus maxAge). */
export const clearSessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.COOKIE_SECURE,
  path: "/",
};

export const sessionCookieOptions = {
  ...clearSessionCookieOptions,
  maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
};

// ── Email tokens (verify email, reset password) ──────────────────────────────

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** Creates a single-use token; only its SHA-256 hash is stored. Returns the raw token for the email. */
export async function createEmailToken(userId: string, type: TokenType, validHours: number) {
  const token = randomBytes(32).toString("base64url");
  await prisma.emailToken.create({
    data: {
      userId,
      type,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + validHours * 60 * 60 * 1000),
    },
  });
  return token;
}

/**
 * Marks a valid token as used and returns its user id, or null if the token is unknown,
 * already used, expired or of the wrong type. Safe against double use.
 */
export async function consumeEmailToken(token: string, type: TokenType): Promise<string | null> {
  const record = await prisma.emailToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!record || record.type !== type || record.usedAt || record.expiresAt <= new Date()) {
    return null;
  }
  const { count } = await prisma.emailToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  return count === 1 ? record.userId : null;
}

// ── User shape returned by the API ───────────────────────────────────────────

export const authUserSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  emailVerifiedAt: true,
  organisation: { select: { id: true, name: true, slug: true, status: true } },
} satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof authUserSelect }>;

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: UserRow["role"];
  emailVerified: boolean;
  organisation: UserRow["organisation"];
};

export function toAuthUser(row: UserRow): AuthUser {
  const { emailVerifiedAt, ...rest } = row;
  return { ...rest, emailVerified: emailVerifiedAt !== null };
}

export const normaliseEmail = (email: string) => email.trim().toLowerCase();
