import { Router, type Request } from "express";
import { siteSettings } from "../config/site.js";
import { prisma } from "../db/prisma.js";
import {
  featuredReleases,
  findLegacyRelease,
  getPublicRelease,
  publicReleaseWhere,
  searchReleases,
  sitemapEntries,
} from "../services/public.service.js";
import { releaseQuerySchema } from "../validators/public.js";

// Public reading routes: no login needed (TRD 7.3, 11, 12).
export const publicRouter = Router();

// Industries and regions for filters and forms. Industries carry the number of public releases
// in each, for the homepage industry cards (Change 6).
publicRouter.get("/taxonomy", async (_req, res) => {
  const [industries, regions, counts] = await Promise.all([
    prisma.industry.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    prisma.region.findMany({
      where: { countryCode: siteSettings.defaultCountry },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    prisma.release.groupBy({
      by: ["industryId"],
      where: publicReleaseWhere(),
      _count: { _all: true },
    }),
  ]);
  const count = new Map(counts.map((c) => [c.industryId, c._count._all]));
  res.json({
    industries: industries.map((i) => ({ ...i, count: count.get(i.id) ?? 0 })),
    regions,
  });
});

publicRouter.get("/releases", async (req, res) => {
  res.json(await searchReleases(releaseQuerySchema.parse(req.query)));
});

publicRouter.get(
  "/releases/:organisation/:slug",
  async (req: Request<{ organisation: string; slug: string }>, res) => {
    res.json(await getPublicRelease(req.params.organisation, req.params.slug));
  },
);

// Old single-slug addresses (before Change 3): where the release lives now, for a 301.
publicRouter.get("/legacy-releases/:slug", async (req: Request<{ slug: string }>, res) => {
  res.json(await findLegacyRelease(req.params.slug));
});

publicRouter.get("/featured", async (_req, res) => {
  res.json({ items: await featuredReleases() });
});

publicRouter.get("/sitemap", async (_req, res) => {
  res.json({ releases: await sitemapEntries() });
});
