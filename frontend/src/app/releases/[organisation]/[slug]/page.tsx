import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Tag } from "@/components/Badge";
import { ReleaseArticle } from "@/components/ReleaseArticle";
import { ReleaseGrid } from "@/components/ReleaseCard";
import { SaveButton } from "@/components/SaveButton";
import { ShareActions } from "@/components/ShareActions";
import { WakingUp } from "@/components/WakingUp";
import { siteConfig, siteUrl } from "@/lib/config";
import { imageVariant } from "@/lib/images";
import { PAGE_REVALIDATE, loadPublic } from "@/lib/public";
import type { PublicRelease, ReleaseCardData } from "@/lib/types";
import { publicReleaseHref } from "@/lib/urls";

type Loaded = { release: PublicRelease; related: ReleaseCardData[] };

// Public address: /releases/{organisation-slug}/{release-slug} (PRD 4.2). The published date is
// shown on the page and in the structured data, not in the address.
const load = (organisation: string, slug: string) =>
  loadPublic<Loaded>(
    `/public/releases/${encodeURIComponent(organisation)}/${encodeURIComponent(slug)}`,
    PAGE_REVALIDATE,
  );

export async function generateMetadata({
  params,
}: PageProps<"/releases/[organisation]/[slug]">): Promise<Metadata> {
  const { organisation, slug } = await params;
  const res = await load(organisation, slug);
  if (!res.ok) return { title: res.notFound ? "Release not found" : "Press release" };
  const r = res.data.release;
  const url = publicReleaseHref(r.organisation.slug, r.slug);
  return {
    title: r.title,
    description: r.summary,
    alternates: { canonical: url },
    // Demo releases are sample content and must not be indexed (FR-13).
    robots: r.isDemo ? { index: false, follow: false } : undefined,
    openGraph: {
      type: "article",
      url,
      title: r.title,
      description: r.summary,
      siteName: siteConfig.name,
      publishedTime: r.publishedAt,
      modifiedTime: r.updatedAt,
      ...(r.coverImageUrl && {
        images: [{ url: imageVariant(r.coverImageUrl, "hero"), alt: r.coverImageAlt ?? "" }],
      }),
    },
    twitter: { card: r.coverImageUrl ? "summary_large_image" : "summary" },
  };
}

/** schema.org NewsArticle, so search engines read the dates and publisher. */
function structuredData(r: PublicRelease) {
  const data = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: r.title,
    description: r.summary,
    datePublished: r.publishedAt,
    dateModified: r.updatedAt,
    mainEntityOfPage: `${siteUrl}${publicReleaseHref(r.organisation.slug, r.slug)}`,
    author: { "@type": "Organization", name: r.organisation.name },
    publisher: { "@type": "Organization", name: siteConfig.name },
    ...(r.coverImageUrl && { image: [imageVariant(r.coverImageUrl, "hero")] }),
  };
  // "<" is escaped so text in the release can never close the script element.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export default async function ReleasePage({
  params,
}: PageProps<"/releases/[organisation]/[slug]">) {
  const { organisation, slug } = await params;
  const res = await load(organisation, slug);
  if (!res.ok) {
    if (res.notFound) notFound();
    return (
      <div className="page-container py-10 sm:py-14">
        <WakingUp what="this release" />
      </div>
    );
  }
  const { release, related } = res.data;

  return (
    <div className="page-container py-10 sm:py-14">
      {!release.isDemo && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: structuredData(release) }}
        />
      )}
      <div className="mx-auto max-w-3xl space-y-10">
        <nav aria-label="Breadcrumb" className="text-sm print:hidden">
          <Link href="/releases" className="inline-flex min-h-11 items-center">
            All releases
          </Link>
        </nav>
        {release.isDemo && (
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <Tag>Demo</Tag> Sample content to show how releases look. Not a real announcement.
          </p>
        )}
        <ReleaseArticle
          release={release}
          actions={
            <>
              <SaveButton releaseId={release.id} title={release.title} />
              <ShareActions />
            </>
          }
          industryHref={`/releases?industry=${release.industry.slug}`}
          regionHref={`/releases?region=${release.region.slug}`}
        />
      </div>

      {related.length > 0 && (
        <section
          aria-labelledby="related-heading"
          className="mt-14 space-y-6 border-t border-line pt-10 print:hidden"
        >
          <h2 id="related-heading" className="text-2xl">
            More from {release.industry.name}
          </h2>
          <ReleaseGrid releases={related} headingLevel={3} />
        </section>
      )}
    </div>
  );
}
