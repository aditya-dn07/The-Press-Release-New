// Release rules for publishers (PRD 5 and 6, TRD 7.3 and 12): ownership, editing, submit checks
// and the one function every status change goes through.
import { prisma } from "../db/prisma.js";
import { Prisma, type ReleaseStatus } from "../generated/prisma/client.js";
import { limits } from "../config/limits.js";
import { AppError } from "../middleware/error.js";
import type { ReleaseInput } from "../validators/publisher.js";
import { isOwnImageUrl } from "./image.service.js";
import { EMPTY_DOC, renderBody } from "./richtext.service.js";
import { codeFromRef, releaseRef, uniqueCode } from "./slug.js";

// ── Status transitions (TRD 12) ──────────────────────────────────────────────────────────────

export type Actor = "PUBLISHER" | "ADMIN";
export const STATUSES: ReleaseStatus[] = ["DRAFT", "PENDING", "PUBLISHED", "REJECTED", "WITHDRAWN"];

/** The only allowed changes. `null` is a release that does not exist yet. */
export const TRANSITIONS: ReadonlyArray<{
  from: ReleaseStatus | null;
  to: ReleaseStatus;
  by: Actor;
}> = [
  { from: null, to: "DRAFT", by: "PUBLISHER" }, // create (also duplicate)
  { from: "DRAFT", to: "PENDING", by: "PUBLISHER" }, // submit, with checks
  { from: "PENDING", to: "PUBLISHED", by: "ADMIN" }, // approve
  { from: "PENDING", to: "REJECTED", by: "ADMIN" }, // reject, with reason
  { from: "REJECTED", to: "DRAFT", by: "PUBLISHER" }, // edit after rejection
  { from: "PUBLISHED", to: "WITHDRAWN", by: "ADMIN" }, // unpublish, with reason
];

export const canTransition = (from: ReleaseStatus | null, to: ReleaseStatus, by: Actor) =>
  TRANSITIONS.some((t) => t.from === from && t.to === to && t.by === by);

export function assertTransition(from: ReleaseStatus | null, to: ReleaseStatus, by: Actor) {
  if (!canTransition(from, to, by)) {
    throw new AppError(
      409,
      "INVALID_STATUS_CHANGE",
      `A release cannot go from ${from ?? "new"} to ${to}${by === "PUBLISHER" ? " by its publisher" : ""}.`,
    );
  }
}

/**
 * Changes status (plus any other columns) only if the release is still in `from`, so two
 * requests racing each other cannot both succeed. Every status-changing route calls this.
 */
export async function changeStatus(
  db: Prisma.TransactionClient | typeof prisma,
  id: string,
  from: ReleaseStatus,
  to: ReleaseStatus,
  by: Actor,
  data: Prisma.ReleaseUncheckedUpdateManyInput = {},
) {
  assertTransition(from, to, by);
  const { count } = await db.release.updateMany({
    where: { id, status: from },
    data: { ...data, status: to },
  });
  if (count !== 1) {
    throw new AppError(
      409,
      "STATUS_CHANGED",
      "This release was changed in the meantime. Reload the page and try again.",
    );
  }
}

export const isEditable = (status: ReleaseStatus) => status === "DRAFT" || status === "REJECTED";

// ── Reading ──────────────────────────────────────────────────────────────────────────────────

const lockedMessage: Record<ReleaseStatus, string> = {
  DRAFT: "",
  REJECTED: "",
  PENDING: "This release is waiting for review and cannot be changed.",
  PUBLISHED: "Published releases cannot be edited. Duplicate it as a new draft instead.",
  WITHDRAWN: "Withdrawn releases cannot be edited. Duplicate it as a new draft instead.",
};

/** Loads a release only if it belongs to the organisation; anything else is a 404 (TRD 7.3). */
export async function findOwnRelease(organisationId: string, id: string) {
  const release = await prisma.release.findFirst({
    where: { id, organisationId },
    include: {
      organisation: { select: { slug: true } },
      industry: { select: { id: true, name: true, slug: true } },
      region: { select: { id: true, name: true, slug: true } },
      reviews: {
        where: { decision: "REJECTED" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { reason: true, createdAt: true },
      },
    },
  });
  if (!release) throw new AppError(404, "NOT_FOUND", "Release not found");
  return release;
}

type OwnRelease = Awaited<ReturnType<typeof findOwnRelease>>;

export function toPublisherRelease(r: OwnRelease) {
  const { reviews, bodyText, ...rest } = r;
  return {
    ...rest,
    ref: releaseRef(r.title, r.code),
    editable: isEditable(r.status),
    rejectionReason: r.status === "REJECTED" ? (reviews[0]?.reason ?? null) : null,
  };
}

// ── Saving ───────────────────────────────────────────────────────────────────────────────────

async function checkTaxonomy(input: ReleaseInput) {
  const [industry, region] = await Promise.all([
    prisma.industry.findUnique({ where: { id: input.industryId }, select: { id: true } }),
    prisma.region.findFirst({
      where: { id: input.regionId, countryCode: "NZ" },
      select: { id: true },
    }),
  ]);
  const fields: Record<string, string> = {};
  if (!industry) fields.industryId = "Choose an industry from the list";
  if (!region) fields.regionId = "Choose a region from the list";
  if (input.coverImageUrl && !isOwnImageUrl(input.coverImageUrl))
    fields.coverImageUrl = "Upload the cover image through The Press Release";
  if (Object.keys(fields).length)
    throw new AppError(400, "VALIDATION_ERROR", "Some fields are invalid", fields);
}

/** Columns written on create and update. The body is validated and rendered here. */
async function releaseData(input: ReleaseInput) {
  await checkTaxonomy(input);
  const body = renderBody(input.bodyJson ?? EMPTY_DOC);
  return {
    title: input.title,
    summary: input.summary,
    bodyJson: body.bodyJson as Prisma.InputJsonValue,
    bodyHtml: body.bodyHtml,
    bodyText: body.bodyText,
    wordCount: body.wordCount,
    industryId: input.industryId,
    regionId: input.regionId,
    city: input.city,
    byline: input.byline,
    boilerplate: input.boilerplate,
    contactName: input.contactName,
    contactEmail: input.contactEmail,
    contactPhone: input.contactPhone,
    coverImageUrl: input.coverImageUrl,
    coverImagePublicId: input.coverImageUrl ? input.coverImagePublicId : null,
    coverImageAlt: input.coverImageUrl ? input.coverImageAlt : null,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Turns a URL reference into a release id: either the id itself or "{title-slug}-{code}", looked
 * up by the code at the end (the title part may be stale). 404 when nothing matches.
 */
export async function resolveReleaseId(ref: string): Promise<string> {
  if (UUID.test(ref)) return ref;
  const code = codeFromRef(ref);
  const row = code
    ? await prisma.release.findUnique({ where: { code }, select: { id: true } })
    : null;
  if (!row) throw new AppError(404, "NOT_FOUND", "Release not found");
  return row.id;
}

const newCode = () =>
  uniqueCode(async (code) =>
    Boolean(await prisma.release.findUnique({ where: { code }, select: { id: true } })),
  );

export async function createRelease(organisationId: string, input: ReleaseInput) {
  assertTransition(null, "DRAFT", "PUBLISHER");
  const data = await releaseData(input);
  const { id } = await prisma.release.create({
    // No public slug yet: it is made from the title on first publication (PRD 5 rule 5).
    data: { ...data, organisationId, code: await newCode(), status: "DRAFT" },
    select: { id: true },
  });
  return findOwnRelease(organisationId, id);
}

/** Edits a Draft, or a Rejected release (which moves it back to Draft, PRD 5 rule 1). */
export async function updateRelease(organisationId: string, id: string, input: ReleaseInput) {
  const current = await findOwnRelease(organisationId, id);
  if (!isEditable(current.status))
    throw new AppError(409, "RELEASE_LOCKED", lockedMessage[current.status]);
  const data = await releaseData(input);
  if (current.status === "REJECTED") {
    await changeStatus(prisma, id, "REJECTED", "DRAFT", "PUBLISHER", data);
  } else {
    const { count } = await prisma.release.updateMany({
      where: { id, status: "DRAFT" },
      data,
    });
    if (count !== 1)
      throw new AppError(409, "STATUS_CHANGED", "This release changed. Reload and try again.");
  }
  return findOwnRelease(organisationId, id);
}

export async function deleteDraft(organisationId: string, id: string) {
  const current = await findOwnRelease(organisationId, id);
  if (current.status !== "DRAFT")
    throw new AppError(409, "RELEASE_LOCKED", "Only drafts can be deleted.");
  await prisma.$transaction([
    prisma.releaseReview.deleteMany({ where: { releaseId: id } }),
    prisma.release.deleteMany({ where: { id, status: "DRAFT" } }),
  ]);
}

/** Copies the content into a new Draft (PRD 5 rule 3). Status, dates and flags start fresh. */
export async function duplicateRelease(organisationId: string, id: string) {
  const r = await findOwnRelease(organisationId, id);
  assertTransition(null, "DRAFT", "PUBLISHER");
  const { id: newId } = await prisma.release.create({
    data: {
      organisationId,
      code: await newCode(),
      status: "DRAFT",
      title: r.title,
      summary: r.summary,
      bodyJson: r.bodyJson as Prisma.InputJsonValue,
      bodyHtml: r.bodyHtml,
      bodyText: r.bodyText,
      wordCount: r.wordCount,
      byline: r.byline,
      city: r.city,
      boilerplate: r.boilerplate,
      contactName: r.contactName,
      contactEmail: r.contactEmail,
      contactPhone: r.contactPhone,
      coverImageUrl: r.coverImageUrl,
      coverImagePublicId: r.coverImagePublicId,
      coverImageAlt: r.coverImageAlt,
      industryId: r.industryId,
      regionId: r.regionId,
      countryCode: r.countryCode,
    },
    select: { id: true },
  });
  return findOwnRelease(organisationId, newId);
}

// ── Submitting ───────────────────────────────────────────────────────────────────────────────

/** Everything missing or out of range for submission, as field -> message (FR-35). */
export function missingForSubmit(r: OwnRelease, declaration: unknown): Record<string, string> {
  const R = limits.release;
  const fields: Record<string, string> = {};
  const title = r.title.trim().length;
  if (title < R.title.min || title > R.title.max)
    fields.title = `Title: ${R.title.min} to ${R.title.max} characters (now ${title})`;
  const summary = r.summary.trim().length;
  if (summary < R.summary.min || summary > R.summary.max)
    fields.summary = `Summary: ${R.summary.min} to ${R.summary.max} characters (now ${summary})`;
  if (r.wordCount < R.bodyWords.min || r.wordCount > R.bodyWords.max)
    fields.bodyJson = `Body: ${R.bodyWords.min} to ${R.bodyWords.max.toLocaleString("en-NZ")} words (now ${r.wordCount})`;
  if (!r.contactName.trim()) fields.contactName = "Media contact name is missing";
  if (!r.contactEmail.trim()) fields.contactEmail = "Media contact email is missing";
  if (r.coverImageUrl && !r.coverImageAlt?.trim())
    fields.coverImageAlt = "Cover image description (alt text) is missing";
  if (declaration !== true)
    fields.declaration =
      "Tick the declaration to confirm you are authorised to publish this release";
  return fields;
}

type Submitter = {
  emailVerified: boolean;
  organisation: { id: string; status: "PENDING" | "VERIFIED" | "SUSPENDED" };
};

/** DRAFT -> PENDING with the checks from TRD 7.3: verified email, verified organisation. */
export async function submitRelease(user: Submitter, id: string, declaration: unknown) {
  const r = await findOwnRelease(user.organisation.id, id);
  if (r.status !== "DRAFT") {
    throw new AppError(
      409,
      "INVALID_STATUS_CHANGE",
      r.status === "PENDING"
        ? "This release has already been submitted."
        : "Only drafts can be submitted. Edit the release first.",
    );
  }
  if (!user.emailVerified)
    throw new AppError(
      403,
      "EMAIL_NOT_VERIFIED",
      "Confirm your email address before submitting. Use the link we sent you.",
    );
  if (user.organisation.status !== "VERIFIED")
    throw new AppError(
      403,
      "ORGANISATION_NOT_VERIFIED",
      user.organisation.status === "SUSPENDED"
        ? "Your organisation is suspended, so releases cannot be submitted."
        : "Your organisation is waiting for verification by our team. You can keep the release as a draft and submit it once verified.",
    );
  const fields = missingForSubmit(r, declaration);
  if (Object.keys(fields).length)
    throw new AppError(400, "VALIDATION_ERROR", "Your release is not ready to submit", fields);

  await changeStatus(prisma, id, "DRAFT", "PENDING", "PUBLISHER", { submittedAt: new Date() });
  return findOwnRelease(user.organisation.id, id);
}
