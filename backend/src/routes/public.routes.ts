import { Router, type Request } from "express";
import { siteSettings } from "../config/site.js";
import { prisma } from "../db/prisma.js";
import {
  featuredReleases,
  getPublicRelease,
  searchReleases,
  sitemapEntries,
} from "../services/public.service.js";
import { releaseQuerySchema } from "../validators/public.js";

// Public reading routes: no login needed (TRD 7.3, 11, 12).
export const publicRouter = Router();

// Industries and regions for filters and forms.
publicRouter.get("/taxonomy", async (_req, res) => {
  const [industries, regions] = await Promise.all([
    prisma.industry.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    prisma.region.findMany({
      where: { countryCode: siteSettings.defaultCountry },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);
  res.json({ industries, regions });
});

publicRouter.get("/releases", async (req, res) => {
  res.json(await searchReleases(releaseQuerySchema.parse(req.query)));
});

publicRouter.get("/releases/:slug", async (req: Request<{ slug: string }>, res) => {
  res.json(await getPublicRelease(req.params.slug));
});

publicRouter.get("/featured", async (_req, res) => {
  res.json({ items: await featuredReleases() });
});

publicRouter.get("/sitemap", async (_req, res) => {
  res.json({ releases: await sitemapEntries() });
});
