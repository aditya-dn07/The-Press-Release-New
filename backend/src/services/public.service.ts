// Public reading (PRD 4.2, TRD 6 and 11). Every public query is built on publicReleaseWhere(),
// so nothing unpublished, from an unverified organisation or (when hidden) demo content leaks.
import { env } from "../config/env.js";
import { prisma } from "../db/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { AppError } from "../middleware/error.js";
import { siteSettings } from "../config/site.js";

/** The one filter for public releases (TRD 6). Use it for every public query. */
export function publicReleaseWhere(): Prisma.ReleaseWhereInput {
  return {
    status: "PUBLISHED",
    organisation: { status: "VERIFIED" },
    ...(env.SHOW_DEMO_CONTENT ? {} : { isDemo: false }),
  };
}

/** Fields shown on a release card (FR-11). */
export const cardSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  coverImageUrl: true,
  coverImageAlt: true,
  publishedAt: true,
  isDemo: true,
  city: true,
  industry: { select: { name: true, slug: true } },
  region: { select: { name: true, slug: true } },
  organisation: { select: { name: true, slug: true } },
} as const;

/**
 * Midnight at the start of `day` (YYYY-MM-DD) in the site timezone, as a UTC Date. Works out the
 * zone's offset for that date with Intl, so daylight saving is handled.
 */
export function startOfDayInZone(day: string, timeZone = siteSettings.timezone): Date {
  const [y, m, d] = day.split("-").map(Number);
  const utcGuess = Date.UTC(y, m - 1, d);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(new Date(utcGuess))
      .map((p) => [p.type, p.value]),
  );
  const asIfUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  const offset = asIfUtc - utcGuess; // how far the zone is ahead of UTC at that moment
  return new Date(utcGuess - offset);
}

const addDays = (day: string, n: number) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
};

export type ReleaseQuery = {
  q?: string;
  industry?: string;
  region?: string;
  from?: string;
  to?: string;
  sort: "newest" | "oldest";
  page: number;
  pageSize: number;
};

export async function searchReleases(query: ReleaseQuery) {
  const q = query.q?.trim();
  const and: Prisma.ReleaseWhereInput[] = [publicReleaseWhere()];
  if (q) {
    and.push({
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { summary: { contains: q, mode: "insensitive" } },
        { bodyText: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (query.industry) and.push({ industry: { slug: query.industry } });
  if (query.region)
    and.push({ region: { slug: query.region, countryCode: siteSettings.defaultCountry } });
  if (query.from || query.to) {
    and.push({
      publishedAt: {
        ...(query.from && { gte: startOfDayInZone(query.from) }),
        // "to" includes the whole day: everything before the start of the next day.
        ...(query.to && { lt: startOfDayInZone(addDays(query.to, 1)) }),
      },
    });
  }
  const where: Prisma.ReleaseWhereInput = { AND: and };
  const direction = query.sort === "oldest" ? "asc" : "desc";
  const [total, items] = await Promise.all([
    prisma.release.count({ where }),
    prisma.release.findMany({
      where,
      orderBy: [{ publishedAt: direction }, { id: direction }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: cardSelect,
    }),
  ]);
  return {
    items,
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

/**
 * One public release, by organisation slug and release slug (PRD 4.2), with up to three related
 * releases from the same industry (FR-12).
 */
export async function getPublicRelease(organisationSlug: string, slug: string) {
  const release = await prisma.release.findFirst({
    where: { AND: [publicReleaseWhere(), { slug, organisation: { slug: organisationSlug } }] },
    select: {
      id: true,
      slug: true,
      title: true,
      summary: true,
      bodyHtml: true,
      byline: true,
      city: true,
      boilerplate: true,
      contactName: true,
      contactEmail: true,
      contactPhone: true,
      coverImageUrl: true,
      coverImageAlt: true,
      publishedAt: true,
      updatedAt: true,
      isDemo: true,
      industryId: true,
      industry: { select: { name: true, slug: true } },
      region: { select: { name: true, slug: true } },
      organisation: { select: { name: true, slug: true, logoUrl: true, website: true } },
    },
  });
  if (!release) throw new AppError(404, "NOT_FOUND", "Release not found");
  const related = await prisma.release.findMany({
    where: {
      AND: [publicReleaseWhere(), { industryId: release.industryId, id: { not: release.id } }],
    },
    orderBy: { publishedAt: "desc" },
    take: 3,
    select: cardSelect,
  });
  const { industryId: _industryId, ...rest } = release;
  return { release: rest, related };
}

/** Featured releases for the homepage (FR-44), newest featured first. */
export function featuredReleases(limit = 6) {
  return prisma.release.findMany({
    where: { AND: [publicReleaseWhere(), { featured: true }] },
    orderBy: [{ featuredAt: "desc" }, { publishedAt: "desc" }],
    take: limit,
    select: cardSelect,
  });
}

/** Slugs for sitemap.xml (FR-13). Demo releases are noindex, so they are left out. */
export function sitemapEntries() {
  return prisma.release.findMany({
    where: { AND: [publicReleaseWhere(), { isDemo: false }] },
    orderBy: { publishedAt: "desc" },
    take: 50_000, // the sitemap protocol's limit per file
    select: { slug: true, updatedAt: true, organisation: { select: { slug: true } } },
  });
}

/**
 * Where an old address (/releases/{slug}, before per-organisation URLs) lives now, for the 301
 * redirect. Only public releases are found; the oldest wins if two ever share an old slug.
 */
export async function findLegacyRelease(legacySlug: string) {
  const release = await prisma.release.findFirst({
    where: { AND: [publicReleaseWhere(), { legacySlug }] },
    orderBy: { publishedAt: "asc" },
    select: { slug: true, organisation: { select: { slug: true } } },
  });
  if (!release?.slug) throw new AppError(404, "NOT_FOUND", "Release not found");
  return { organisationSlug: release.organisation.slug, slug: release.slug };
}
