import { Router } from "express";
import type { z } from "zod";
import { SHORTLIST_MAX } from "../config/limits.js";
import { prisma } from "../db/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import { validateBody } from "../middleware/validate.js";
import {
  authUserSelect,
  checkPassword,
  hashPassword,
  toAuthUser,
} from "../services/auth.service.js";
import { adminPasswordManaged } from "../services/admin-account.js";
import { cardSelect, publicReleaseWhere } from "../services/public.service.js";
import { changePasswordSchema, updateMeSchema } from "../validators/auth.js";

// FR-06 profile and password; FR-20 to FR-23 shortlist. Any logged-in user (TRD 7.3).
export const meRouter = Router();
meRouter.use(requireAuth);

meRouter.patch("/", validateBody(updateMeSchema), async (req, res) => {
  const { name } = req.body as z.infer<typeof updateMeSchema>;
  const row = await prisma.user.update({
    where: { id: req.user!.id },
    data: { name },
    select: authUserSelect,
  });
  res.json({ user: toAuthUser(row) });
});

meRouter.post("/password", validateBody(changePasswordSchema), async (req, res) => {
  const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;
  if (req.user!.role === "ADMIN") throw adminPasswordManaged();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  if (!(await checkPassword(currentPassword, user.passwordHash))) {
    throw new AppError(400, "VALIDATION_ERROR", "Your current password is incorrect", {
      currentPassword: "Your current password is incorrect",
    });
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(newPassword) },
  });
  res.json({ message: "Your password has been changed." });
});

// ── Shortlist (FR-20 to FR-23) ───────────────────────────────────────────────────────────────

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const releaseIdParam = (id: string) => {
  if (!UUID.test(id)) throw new AppError(404, "NOT_FOUND", "Release not found");
  return id;
};

/** Saved releases, newest saved first. Ones no longer public come back as unavailable. */
meRouter.get("/shortlist", async (req, res) => {
  const rows = await prisma.shortlist.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: "desc" },
    select: { releaseId: true, createdAt: true, release: { select: { title: true } } },
  });
  const visible = await prisma.release.findMany({
    where: { AND: [publicReleaseWhere(), { id: { in: rows.map((r) => r.releaseId) } }] },
    select: cardSelect,
  });
  const byId = new Map(visible.map((r) => [r.id, r]));
  res.json({
    items: rows.map((row) => {
      const release = byId.get(row.releaseId);
      return release
        ? { releaseId: row.releaseId, savedAt: row.createdAt, available: true, release }
        : {
            releaseId: row.releaseId,
            savedAt: row.createdAt,
            available: false,
            title: row.release.title,
          };
    }),
    max: SHORTLIST_MAX,
  });
});

/** Just the saved ids, so Save buttons can show their state. */
meRouter.get("/shortlist/ids", async (req, res) => {
  const rows = await prisma.shortlist.findMany({
    where: { userId: req.user!.id },
    select: { releaseId: true },
  });
  res.json({ ids: rows.map((r) => r.releaseId) });
});

/** Saves a public release. Saving one already saved is fine (idempotent). */
meRouter.put("/shortlist/:releaseId", async (req, res) => {
  const releaseId = releaseIdParam(req.params.releaseId);
  const userId = req.user!.id;
  const release = await prisma.release.findFirst({
    where: { AND: [publicReleaseWhere(), { id: releaseId }] },
    select: { id: true },
  });
  if (!release) throw new AppError(404, "NOT_FOUND", "This release is not available");
  const existing = await prisma.shortlist.findUnique({
    where: { userId_releaseId: { userId, releaseId } },
  });
  if (!existing) {
    if ((await prisma.shortlist.count({ where: { userId } })) >= SHORTLIST_MAX)
      throw new AppError(
        409,
        "SHORTLIST_FULL",
        `Your shortlist is full (${SHORTLIST_MAX} releases). Remove some to save more.`,
      );
    await prisma.shortlist.upsert({
      where: { userId_releaseId: { userId, releaseId } },
      create: { userId, releaseId },
      update: {},
    });
  }
  res.status(existing ? 200 : 201).json({ saved: true });
});

/** Removes a saved release, available or not. Removing one that is not saved is fine. */
meRouter.delete("/shortlist/:releaseId", async (req, res) => {
  const releaseId = releaseIdParam(req.params.releaseId);
  await prisma.shortlist.deleteMany({ where: { userId: req.user!.id, releaseId } });
  res.status(204).end();
});
