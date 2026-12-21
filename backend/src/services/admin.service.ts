// Admin decisions (PRD 4.5, TRD 12): approve, reject, unpublish, feature, and organisation
// status. Every release status change goes through changeStatus(); every decision writes a
// ReleaseReview row and sends its email in the same request.
import { prisma } from "../db/prisma.js";
import type { OrganisationStatus, ReleaseStatus } from "../generated/prisma/client.js";
import { AppError } from "../middleware/error.js";
import {
  sendOrganisationVerified,
  sendReleaseApproved,
  sendReleaseRejected,
} from "./email.service.js";
import { changeStatus } from "./release.service.js";
import { releaseRef, releaseSlugBase, uniqueFrom } from "./slug.js";

const ownerSelect = { select: { email: true, name: true } } as const;

/** A release with everything the review page shows, or 404. */
export async function findReleaseForAdmin(id: string) {
  const release = await prisma.release.findUnique({
    where: { id },
    include: {
      industry: { select: { id: true, name: true, slug: true } },
      region: { select: { id: true, name: true, slug: true } },
      organisation: {
        select: {
          id: true,
          name: true,
          slug: true,
          website: true,
          description: true,
          logoUrl: true,
          status: true,
          createdAt: true,
          owner: { select: { name: true, email: true, emailVerifiedAt: true } },
        },
      },
      reviews: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          decision: true,
          reason: true,
          createdAt: true,
          reviewer: { select: { name: true } },
        },
      },
    },
  });
  if (!release) throw new AppError(404, "NOT_FOUND", "Release not found");
  const { bodyText: _bodyText, ...rest } = release;
  return { ...rest, ref: releaseRef(release.title, release.code) };
}

export async function listReleasesForAdmin(status: ReleaseStatus) {
  const [items, grouped] = await Promise.all([
    prisma.release.findMany({
      where: { status },
      // The queue is oldest first (FR-40); other lists show the most recent first.
      orderBy:
        status === "PENDING"
          ? [{ submittedAt: "asc" }, { createdAt: "asc" }]
          : status === "PUBLISHED"
            ? [{ publishedAt: "desc" }]
            : [{ updatedAt: "desc" }],
      take: 200,
      select: {
        id: true,
        code: true,
        slug: true,
        title: true,
        status: true,
        featured: true,
        isDemo: true,
        submittedAt: true,
        publishedAt: true,
        updatedAt: true,
        industry: { select: { name: true } },
        region: { select: { name: true } },
        organisation: { select: { id: true, name: true, slug: true, status: true } },
      },
    }),
    prisma.release.groupBy({ by: ["status"], _count: true }),
  ]);
  const counts: Record<ReleaseStatus, number> = {
    DRAFT: 0,
    PENDING: 0,
    PUBLISHED: 0,
    REJECTED: 0,
    WITHDRAWN: 0,
  };
  for (const g of grouped) counts[g.status] = g._count;
  return { items: items.map((r) => ({ ...r, ref: releaseRef(r.title, r.code) })), counts };
}

async function loadWithOwner(id: string) {
  const release = await prisma.release.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      publishedAt: true,
      code: true,
      organisationId: true,
      organisation: { select: { slug: true, status: true, owner: ownerSelect } },
    },
  });
  if (!release) throw new AppError(404, "NOT_FOUND", "Release not found");
  return release;
}

/**
 * The public slug is fixed on first publication (PRD 5 rule 5): the title (60 characters at
 * most, cut at a word), made unique within the organisation with -2, -3...
 */
function publicSlug(id: string, organisationId: string, title: string) {
  return uniqueFrom(releaseSlugBase(title), async (slug) =>
    Boolean(
      await prisma.release.findFirst({
        where: { organisationId, slug, id: { not: id } },
        select: { id: true },
      }),
    ),
  );
}

export async function approveRelease(id: string, reviewerId: string) {
  const r = await loadWithOwner(id);
  if (r.status !== "PENDING")
    throw new AppError(
      409,
      "INVALID_STATUS_CHANGE",
      "Only releases waiting for review can be approved.",
    );
  if (r.organisation.status !== "VERIFIED")
    throw new AppError(
      409,
      "ORGANISATION_NOT_VERIFIED",
      "Verify the organisation before publishing its releases.",
    );
  const slug = r.publishedAt && r.slug ? r.slug : await publicSlug(id, r.organisationId, r.title);
  await prisma.$transaction(async (tx) => {
    await changeStatus(tx, id, "PENDING", "PUBLISHED", "ADMIN", {
      slug,
      publishedAt: r.publishedAt ?? new Date(),
    });
    await tx.releaseReview.create({ data: { releaseId: id, reviewerId, decision: "APPROVED" } });
  });
  await sendReleaseApproved(r.organisation.owner, {
    title: r.title,
    slug,
    organisationSlug: r.organisation.slug,
  });
}

export async function rejectRelease(id: string, reviewerId: string, reason: string) {
  const r = await loadWithOwner(id);
  if (r.status !== "PENDING")
    throw new AppError(
      409,
      "INVALID_STATUS_CHANGE",
      "Only releases waiting for review can be rejected.",
    );
  await prisma.$transaction(async (tx) => {
    await changeStatus(tx, id, "PENDING", "REJECTED", "ADMIN");
    await tx.releaseReview.create({
      data: { releaseId: id, reviewerId, decision: "REJECTED", reason },
    });
  });
  await sendReleaseRejected(r.organisation.owner, { code: r.code, title: r.title }, reason);
}

export async function unpublishRelease(id: string, reviewerId: string, reason: string) {
  const r = await loadWithOwner(id);
  if (r.status !== "PUBLISHED")
    throw new AppError(409, "INVALID_STATUS_CHANGE", "Only published releases can be unpublished.");
  await prisma.$transaction(async (tx) => {
    await changeStatus(tx, id, "PUBLISHED", "WITHDRAWN", "ADMIN", {
      featured: false,
      featuredAt: null,
    });
    await tx.releaseReview.create({
      data: { releaseId: id, reviewerId, decision: "UNPUBLISHED", reason },
    });
  });
}

export async function setFeatured(id: string, featured: boolean) {
  const r = await loadWithOwner(id);
  if (r.status !== "PUBLISHED")
    throw new AppError(409, "INVALID_STATUS_CHANGE", "Only published releases can be featured.");
  await prisma.release.update({
    where: { id },
    data: { featured, featuredAt: featured ? new Date() : null },
  });
}

// ── Organisations (FR-31, FR-45) ─────────────────────────────────────────────────────────────

export async function listOrganisations(status?: OrganisationStatus) {
  const [items, grouped] = await Promise.all([
    prisma.organisation.findMany({
      where: status ? { status } : {},
      // Pending first in "all", then newest; a filtered list is newest first.
      orderBy: [{ createdAt: status === "PENDING" ? "asc" : "desc" }],
      take: 500,
      select: {
        id: true,
        name: true,
        slug: true,
        website: true,
        status: true,
        createdAt: true,
        owner: { select: { name: true, email: true, emailVerifiedAt: true } },
        _count: { select: { releases: true } },
      },
    }),
    prisma.organisation.groupBy({ by: ["status"], _count: true }),
  ]);
  const counts: Record<OrganisationStatus, number> = { PENDING: 0, VERIFIED: 0, SUSPENDED: 0 };
  for (const g of grouped) counts[g.status] = g._count;
  return {
    items: items.map(({ owner, _count, ...o }) => ({
      ...o,
      owner: {
        name: owner.name,
        email: owner.email,
        emailVerified: Boolean(owner.emailVerifiedAt),
      },
      releaseCount: _count.releases,
    })),
    counts,
  };
}

/** Allowed organisation changes: verify a pending one, suspend any, reactivate a suspended one. */
const orgTransitions: Record<
  "verify" | "suspend" | "reactivate",
  { from: OrganisationStatus[]; to: OrganisationStatus }
> = {
  verify: { from: ["PENDING"], to: "VERIFIED" },
  suspend: { from: ["PENDING", "VERIFIED"], to: "SUSPENDED" },
  reactivate: { from: ["SUSPENDED"], to: "VERIFIED" },
};

export async function changeOrganisationStatus(id: string, action: keyof typeof orgTransitions) {
  const org = await prisma.organisation.findUnique({
    where: { id },
    select: { id: true, name: true, status: true, owner: ownerSelect },
  });
  if (!org) throw new AppError(404, "NOT_FOUND", "Organisation not found");
  const { from, to } = orgTransitions[action];
  if (!from.includes(org.status))
    throw new AppError(
      409,
      "INVALID_STATUS_CHANGE",
      `An organisation that is ${org.status.toLowerCase()} cannot be changed that way.`,
    );
  const { count } = await prisma.organisation.updateMany({
    where: { id, status: org.status },
    data: { status: to },
  });
  if (count !== 1)
    throw new AppError(409, "STATUS_CHANGED", "This organisation changed. Reload and try again.");
  if (action === "verify") await sendOrganisationVerified(org.owner, { name: org.name });
  return { id, status: to };
}
