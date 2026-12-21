import { Router, type Request } from "express";
import { prisma } from "../db/prisma.js";
import { requireRole } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import { validateBody } from "../middleware/validate.js";
import { isOwnImageUrl } from "../services/image.service.js";
import { releaseRef } from "../services/slug.js";
import {
  STATUSES,
  createRelease,
  deleteDraft,
  duplicateRelease,
  findOwnRelease,
  resolveReleaseId,
  submitRelease,
  toPublisherRelease,
  updateRelease,
} from "../services/release.service.js";
import { organisationSchema, releaseSchema, statusFilterSchema } from "../validators/publisher.js";

/** The publisher's organisation; every publisher route works inside it (TRD 7.3). */
function ownOrganisation(req: Request) {
  const organisation = req.user?.organisation;
  if (!organisation) throw new AppError(403, "FORBIDDEN", "Your account has no organisation");
  return organisation;
}

const organisationSelect = {
  id: true,
  name: true,
  slug: true,
  website: true,
  description: true,
  logoUrl: true,
  boilerplate: true,
  contactName: true,
  contactEmail: true,
  contactPhone: true,
  status: true,
} as const;

// ── /api/organisation ────────────────────────────────────────────────────────────────────────

export const organisationRouter = Router();
organisationRouter.use(requireRole("PUBLISHER"));

organisationRouter.get("/", async (req, res) => {
  const organisation = await prisma.organisation.findUniqueOrThrow({
    where: { id: ownOrganisation(req).id },
    select: organisationSelect,
  });
  res.json({ organisation });
});

organisationRouter.patch("/", validateBody(organisationSchema), async (req, res) => {
  const input = req.body as import("zod").infer<typeof organisationSchema>;
  if (input.logoUrl && !isOwnImageUrl(input.logoUrl)) {
    throw new AppError(400, "VALIDATION_ERROR", "Some fields are invalid", {
      logoUrl: "Upload the logo through The Press Release",
    });
  }
  // The slug stays as created; the status is only changed by an admin.
  const organisation = await prisma.organisation.update({
    where: { id: ownOrganisation(req).id },
    data: input,
    select: organisationSelect,
  });
  res.json({ organisation });
});

// ── /api/releases (own releases; :id is the id or the "{title-slug}-{code}" reference) ─────────────────────────────────────────────────────────────

export const releaseRouter = Router();
releaseRouter.use(requireRole("PUBLISHER"));

releaseRouter.get("/", async (req, res) => {
  const { status } = statusFilterSchema.parse(req.query);
  const organisationId = ownOrganisation(req).id;
  const [items, grouped] = await Promise.all([
    prisma.release.findMany({
      where: { organisationId, ...(status && { status }) },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        code: true,
        slug: true,
        title: true,
        status: true,
        wordCount: true,
        createdAt: true,
        updatedAt: true,
        submittedAt: true,
        publishedAt: true,
        industry: { select: { name: true } },
        region: { select: { name: true } },
        reviews: {
          where: { decision: "REJECTED" },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { reason: true },
        },
      },
    }),
    prisma.release.groupBy({ by: ["status"], where: { organisationId }, _count: true }),
  ]);
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<string, number>;
  for (const g of grouped) counts[g.status] = g._count;
  res.json({
    items: items.map(({ reviews, ...r }) => ({
      ...r,
      ref: releaseRef(r.title, r.code),
      rejectionReason: r.status === "REJECTED" ? (reviews[0]?.reason ?? null) : null,
    })),
    counts,
  });
});

releaseRouter.post("/", validateBody(releaseSchema), async (req, res) => {
  const release = await createRelease(ownOrganisation(req).id, req.body);
  res.status(201).json({ release: toPublisherRelease(release) });
});

releaseRouter.get("/:id", async (req, res) => {
  const release = await findOwnRelease(
    ownOrganisation(req).id,
    await resolveReleaseId(req.params.id),
  );
  res.json({ release: toPublisherRelease(release) });
});

releaseRouter.patch(
  "/:id",
  validateBody(releaseSchema),
  async (req: Request<{ id: string }>, res) => {
    const release = await updateRelease(
      ownOrganisation(req).id,
      await resolveReleaseId(req.params.id),
      req.body,
    );
    res.json({ release: toPublisherRelease(release) });
  },
);

releaseRouter.delete("/:id", async (req, res) => {
  await deleteDraft(ownOrganisation(req).id, await resolveReleaseId(req.params.id));
  res.status(204).end();
});

releaseRouter.post("/:id/submit", async (req, res) => {
  const user = req.user!;
  const release = await submitRelease(
    { emailVerified: user.emailVerified, organisation: ownOrganisation(req) },
    await resolveReleaseId(req.params.id),
    req.body?.declaration,
  );
  res.json({ release: toPublisherRelease(release) });
});

releaseRouter.post("/:id/duplicate", async (req, res) => {
  const release = await duplicateRelease(
    ownOrganisation(req).id,
    await resolveReleaseId(req.params.id),
  );
  res.status(201).json({ release: toPublisherRelease(release) });
});
