import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/config";
import { LIST_REVALIDATE, loadPublic } from "@/lib/public";
import { publicReleaseHref } from "@/lib/urls";

export const revalidate = 3600;

// sitemap.xml (FR-13): public pages plus every published, non-demo release.
const staticPaths = [
  "",
  "/releases",
  "/how-it-works",
  "/why-us",
  "/faqs",
  "/pricing",
  "/editorial-guidelines",
  "/contact",
  // About, Terms and Privacy are drafts marked noindex; add them here once they are final.
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const res = await loadPublic<{
    releases: { slug: string; updatedAt: string; organisation: { slug: string } }[];
  }>("/public/sitemap", LIST_REVALIDATE);
  return [
    ...staticPaths.map((path) => ({ url: `${siteUrl}${path}` })),
    ...(res.ok
      ? res.data.releases.map((r) => ({
          url: `${siteUrl}${publicReleaseHref(r.organisation.slug, r.slug)}`,
          lastModified: r.updatedAt,
        }))
      : []),
  ];
}
