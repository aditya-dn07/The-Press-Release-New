// Seeds the demo releases (PRD 8 item 6, TRD 13): `npm run seed:demo`. Safe to run more than
// once: organisations and releases are matched by email and slug and updated in place.
// Demo releases are marked isDemo, shown only when SHOW_DEMO_CONTENT=true, and never indexed.
// Run `npm run seed` first (taxonomy).
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../src/db/prisma.js";
import type { Prisma } from "../src/generated/prisma/client.js";
import { renderBody } from "../src/services/richtext.service.js";
import { releaseSlugBase, slugify } from "../src/services/slug.js";
import { demoReleases } from "../seed-data/demo-releases.js";
import { markdownToDoc } from "../seed-data/markdown.js";

const DAY = 24 * 60 * 60 * 1000;

async function demoOrganisation(name: string) {
  const slug = `${slugify(name)}-demo`;
  const email = `demo+${slug}@example.com`;
  const existing = await prisma.organisation.findUnique({ where: { slug } });
  if (existing) return existing;
  const user = await prisma.user.create({
    data: {
      email,
      name,
      role: "PUBLISHER",
      // Nobody can log in as a demo organisation: the password is random and never stored.
      passwordHash: await bcrypt.hash(randomBytes(32).toString("base64url"), 12),
      emailVerifiedAt: new Date(),
      organisation: {
        create: {
          name,
          slug,
          status: "VERIFIED",
          description: `${name} is a fictional organisation used for sample content.`,
        },
      },
    },
    include: { organisation: true },
  });
  return user.organisation!;
}

async function main() {
  const [industries, regions] = await Promise.all([
    prisma.industry.findMany({ select: { id: true, slug: true } }),
    prisma.region.findMany({ where: { countryCode: "NZ" }, select: { id: true, slug: true } }),
  ]);
  if (!industries.length) throw new Error("Run `npm run seed` first: there are no industries.");
  const industryId = new Map(industries.map((i) => [i.slug, i.id]));
  const regionId = new Map(regions.map((r) => [r.slug, r.id]));

  for (const demo of demoReleases) {
    const org = await demoOrganisation(demo.organisation);
    // The same validation and rendering as a release saved in the editor (TRD 8.2).
    const body = renderBody(markdownToDoc(demo.body));
    if (body.wordCount < 50) throw new Error(`${demo.slug}: body has only ${body.wordCount} words`);
    const ind = industryId.get(demo.industry);
    const reg = regionId.get(demo.region);
    if (!ind || !reg) throw new Error(`${demo.slug}: unknown industry or region`);

    const data = {
      title: demo.title,
      summary: demo.summary,
      bodyJson: body.bodyJson as Prisma.InputJsonValue,
      bodyHtml: body.bodyHtml,
      bodyText: body.bodyText,
      wordCount: body.wordCount,
      city: demo.city ?? null,
      boilerplate: `${demo.organisation} is a fictional organisation. This release is sample content that shows how releases look on The Press Release.`,
      contactName: "Sample media contact",
      contactEmail: "media@example.com",
      coverImageUrl: demo.image?.path ?? null,
      coverImageAlt: demo.image?.alt ?? null,
      industryId: ind,
      regionId: reg,
      featured: Boolean(demo.featured),
      featuredAt: demo.featured ? new Date(Date.now() - demo.daysAgo * DAY) : null,
    };
    // One demo release per demo organisation; its public slug is fixed once created.
    const existing = await prisma.release.findFirst({
      where: { organisationId: org.id, isDemo: true },
    });
    if (existing) {
      await prisma.release.update({ where: { id: existing.id }, data });
    } else {
      const at = new Date(Date.now() - demo.daysAgo * DAY);
      await prisma.release.create({
        data: {
          ...data,
          slug: releaseSlugBase(demo.title),
          legacySlug: demo.slug,
          organisationId: org.id,
          status: "PUBLISHED",
          isDemo: true,
          submittedAt: at,
          publishedAt: at,
        },
      });
    }
  }
  console.log(`Seeded ${demoReleases.length} demo releases (shown when SHOW_DEMO_CONTENT=true).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
