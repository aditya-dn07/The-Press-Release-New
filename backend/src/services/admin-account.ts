// The single admin account is managed from backend/.env (ADMIN_EMAIL, ADMIN_PASSWORD), never
// through the API. syncAdminAccount() runs on every backend start, in the seed and in the test
// setup: it creates the admin if missing, or updates its email and password to match .env.
// The password itself is never logged.
import bcrypt from "bcryptjs";
import { BCRYPT_COST, limits } from "../config/limits.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import { AppError } from "../middleware/error.js";

/** The admin password can only be changed in backend/.env (then restart the backend). */
export const adminPasswordManaged = () =>
  new AppError(
    403,
    "ADMIN_PASSWORD_MANAGED",
    "The admin password is managed in the server settings (ADMIN_PASSWORD in backend/.env) and cannot be changed here.",
  );

export type AdminSettings = { email: string; password: string };

export type AdminSyncResult = {
  action: "created" | "updated" | "unchanged";
  email: string;
  /** Other accounts that had the ADMIN role and were changed to readers (only one admin exists). */
  demoted: string[];
};

/** Plain-English problems with the two settings, or an empty list. */
export function adminSettingsProblems(settings: Partial<AdminSettings>): string[] {
  const problems: string[] = [];
  const email = settings.email?.trim() ?? "";
  if (!email) problems.push("ADMIN_EMAIL is required (the email address the admin logs in with)");
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    problems.push("ADMIN_EMAIL must be an email address, like admin@example.com");
  const password = settings.password ?? "";
  if (!password) problems.push("ADMIN_PASSWORD is required (the admin's login password)");
  else if (password.length < limits.password.min)
    problems.push(
      `ADMIN_PASSWORD is too short: it must be at least ${limits.password.min} characters`,
    );
  else if (password.length > limits.password.max)
    problems.push(
      `ADMIN_PASSWORD is too long: it must be at most ${limits.password.max} characters`,
    );
  else if (/change_me/i.test(password))
    problems.push("ADMIN_PASSWORD still has the example placeholder value");
  return problems;
}

// Hashing is slow on purpose (bcrypt), and the test setup syncs before every test, so the hash
// of a given password is computed once per process.
let cachedHash: { password: string; hash: Promise<string> } | null = null;
function hashOnce(password: string) {
  if (cachedHash?.password !== password) {
    cachedHash = { password, hash: bcrypt.hash(password, BCRYPT_COST) };
  }
  return cachedHash.hash;
}

type Db = Pick<PrismaClient, "user" | "$transaction">;

export async function syncAdminAccount(db: Db, settings: AdminSettings): Promise<AdminSyncResult> {
  const problems = adminSettingsProblems(settings);
  if (problems.length) throw new Error(`Admin settings are invalid: ${problems.join("; ")}`);
  const email = settings.email.trim().toLowerCase();

  const admins = await db.user.findMany({
    where: { role: "ADMIN" },
    orderBy: { createdAt: "asc" },
    select: { id: true, email: true, passwordHash: true, emailVerifiedAt: true },
  });
  // The managed admin is the one with the .env email, otherwise the oldest admin (the email in
  // .env was changed). Any other admin row is demoted, so exactly one admin exists.
  const admin = admins.find((a) => a.email === email) ?? admins[0];
  const extras = admins.filter((a) => a !== admin);

  const holder = await db.user.findUnique({ where: { email }, select: { id: true, role: true } });
  if (holder && holder.role !== "ADMIN") {
    throw new Error(
      `ADMIN_EMAIL is already used by a ${holder.role.toLowerCase()} account. ` +
        "Choose a different ADMIN_EMAIL in backend/.env; an existing account is never turned into the admin.",
    );
  }

  let action: AdminSyncResult["action"] = "unchanged";
  await db.$transaction(async (tx) => {
    if (extras.length) {
      await tx.user.updateMany({
        where: { id: { in: extras.map((a) => a.id) } },
        data: { role: "READER" },
      });
    }
    if (!admin) {
      await tx.user.create({
        data: {
          email,
          name: "Administrator",
          role: "ADMIN",
          passwordHash: await hashOnce(settings.password),
          emailVerifiedAt: new Date(),
        },
      });
      action = "created";
      return;
    }
    const passwordMatches = await bcrypt.compare(settings.password, admin.passwordHash);
    if (admin.email !== email || !passwordMatches || !admin.emailVerifiedAt) {
      await tx.user.update({
        where: { id: admin.id },
        data: {
          email,
          ...(passwordMatches ? {} : { passwordHash: await hashOnce(settings.password) }),
          emailVerifiedAt: admin.emailVerifiedAt ?? new Date(),
        },
      });
      action = "updated";
    }
  });
  return { action, email, demoted: extras.map((a) => a.email) };
}

export function describeAdminSync(result: AdminSyncResult): string {
  const lines = [
    result.action === "created"
      ? `Admin account ${result.email} created from backend/.env.`
      : result.action === "updated"
        ? `Admin account ${result.email} updated to match backend/.env.`
        : `Admin account ${result.email} matches backend/.env.`,
  ];
  for (const e of result.demoted) {
    lines.push(`Only one admin is allowed: ${e} was changed to a reader account.`);
  }
  return lines.join("\n");
}
