// Admin overview (PRD FR-39): counts of people, organisations and releases, and how many
// releases each publisher has live, waiting and in draft. On-screen counts only: reports,
// exports and view analytics stay in PRD section 10.
import { prisma } from "../db/prisma.js";
import type { OrganisationStatus, ReleaseStatus } from "../generated/prisma/client.js";

const DAY = 24 * 60 * 60 * 1000;
const PUBLISHER_ROWS = 100;

const releaseStatuses: ReleaseStatus[] = ["DRAFT", "PENDING", "PUBLISHED", "REJECTED", "WITHDRAWN"];

export async function adminOverview(now = new Date()) {
  const since = new Date(now.getTime() - 30 * DAY);
  // One transaction: a single connection (gentler on a remote database than ten at once) and
  // one consistent snapshot, so the totals agree with each other.
  const [
    usersByRole,
    usersUnverified,
    newUsers,
    orgsByStatus,
    releasesByStatus,
    publishedRecently,
    featured,
    oldestPending,
    perOrg,
    organisations,
  ] = await prisma.$transaction([
    prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
    prisma.user.groupBy({
      by: ["role"],
      where: { emailVerifiedAt: null },
      _count: { _all: true },
    }),
    prisma.user.groupBy({
      by: ["role"],
      where: { createdAt: { gte: since } },
      _count: { _all: true },
    }),
    prisma.organisation.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.release.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.release.count({ where: { status: "PUBLISHED", publishedAt: { gte: since } } }),
    prisma.release.count({ where: { status: "PUBLISHED", featured: true } }),
    prisma.release.findFirst({
      where: { status: "PENDING" },
      orderBy: { submittedAt: "asc" },
      select: { submittedAt: true },
    }),
    prisma.release.groupBy({
      by: ["organisationId", "status"],
      _count: { _all: true },
      _max: { publishedAt: true },
    }),
    prisma.organisation.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        createdAt: true,
        owner: { select: { name: true } },
        releases: { where: { isDemo: true }, select: { id: true }, take: 1 },
      },
    }),
  ]);

  const byRole = (rows: { role: string; _count: { _all: number } }[], role: string) =>
    rows.find((r) => r.role === role)?._count._all ?? 0;

  const orgCounts: Record<OrganisationStatus, number> = { PENDING: 0, VERIFIED: 0, SUSPENDED: 0 };
  for (const g of orgsByStatus) orgCounts[g.status] = g._count._all;

  const releaseCounts = Object.fromEntries(releaseStatuses.map((s) => [s, 0])) as Record<
    ReleaseStatus,
    number
  >;
  for (const g of releasesByStatus) releaseCounts[g.status] = g._count._all;

  type Tally = Record<ReleaseStatus, number> & { lastPublishedAt: Date | null };
  const tallies = new Map<string, Tally>();
  for (const g of perOrg) {
    const t =
      tallies.get(g.organisationId) ??
      ({
        ...Object.fromEntries(releaseStatuses.map((s) => [s, 0])),
        lastPublishedAt: null,
      } as Tally);
    t[g.status] = g._count._all;
    if (g.status === "PUBLISHED") t.lastPublishedAt = g._max.publishedAt;
    tallies.set(g.organisationId, t);
  }

  const publishers = organisations
    .map((o) => {
      const t = tallies.get(o.id);
      const total = t ? releaseStatuses.reduce((sum, s) => sum + t[s], 0) : 0;
      return {
        id: o.id,
        name: o.name,
        slug: o.slug,
        status: o.status,
        ownerName: o.owner.name,
        isDemo: o.releases.length > 0,
        live: t?.PUBLISHED ?? 0,
        pending: t?.PENDING ?? 0,
        drafts: t?.DRAFT ?? 0,
        total,
        lastPublishedAt: t?.lastPublishedAt?.toISOString() ?? null,
        joinedAt: o.createdAt.toISOString(),
      };
    })
    // Most live releases first, then most releases overall, then name.
    .sort((a, b) => b.live - a.live || b.total - a.total || a.name.localeCompare(b.name));

  const releaseTotal = releaseStatuses.reduce((sum, s) => sum + releaseCounts[s], 0);

  return {
    users: {
      readers: byRole(usersByRole, "READER"),
      publishers: byRole(usersByRole, "PUBLISHER"),
      readersUnverified: byRole(usersUnverified, "READER"),
      publishersUnverified: byRole(usersUnverified, "PUBLISHER"),
      newReaders30d: byRole(newUsers, "READER"),
      newPublishers30d: byRole(newUsers, "PUBLISHER"),
    },
    organisations: { ...orgCounts, total: organisations.length },
    releases: {
      ...releaseCounts,
      total: releaseTotal,
      published30d: publishedRecently,
      featured,
      oldestPendingAt: oldestPending?.submittedAt?.toISOString() ?? null,
    },
    publishers: publishers.slice(0, PUBLISHER_ROWS),
    publishersShown: Math.min(publishers.length, PUBLISHER_ROWS),
  };
}
