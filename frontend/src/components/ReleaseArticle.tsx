import type { ReactNode } from "react";
import { Eyebrow } from "@/components/Eyebrow";
import { RichTextView } from "@/components/RichTextView";
import { formatDate } from "@/lib/format";
import { imageVariant } from "@/lib/images";

export type ArticleData = {
  title: string;
  summary: string;
  byline: string | null;
  city: string | null;
  industry: { name: string };
  region: { name: string };
  publishedAt: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  bodyHtml: string;
  boilerplate: string | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  organisation?: { name: string; logoUrl: string | null; website: string | null };
};

/**
 * A release as readers see it (FR-12). The public release page, the admin review page and the
 * publisher's read-only view all use this, so the review shows exactly what will be published.
 */
export function ReleaseArticle({
  release: r,
  headingLevel = 1,
  actions,
  industryHref,
  regionHref,
}: {
  release: ArticleData;
  headingLevel?: 1 | 2;
  /** Save, Share and Print on the public page. */
  actions?: ReactNode;
  industryHref?: string;
  regionHref?: string;
}) {
  const Title = headingLevel === 1 ? "h1" : "h2";
  const Sub = headingLevel === 1 ? "h2" : "h3";
  const org = r.organisation;

  return (
    <article className="space-y-8">
      <header className="space-y-4">
        <Eyebrow>
          {industryHref ? <a href={industryHref}>{r.industry.name}</a> : r.industry.name}
          {" · "}
          {regionHref ? <a href={regionHref}>{r.region.name}</a> : r.region.name}
          {/* The city is left out when it has the same name as the region ("Wellington"). */}
          {r.city && r.city.trim().toLowerCase() !== r.region.name.toLowerCase()
            ? ` · ${r.city}`
            : ""}
        </Eyebrow>
        <Title className="break-words text-3xl leading-tight sm:text-4xl lg:text-5xl">
          {r.title}
        </Title>
        <p className="text-lg text-charcoal sm:text-xl">{r.summary}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card border border-line bg-navy-wash px-4 py-4 sm:px-5">
          {org?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- Cloudinary resizes on delivery
            <img
              src={imageVariant(org.logoUrl, "thumb")}
              alt=""
              className="size-12 rounded-card border border-line bg-white object-contain"
            />
          ) : (
            org && (
              <span
                aria-hidden="true"
                className="inline-flex size-12 shrink-0 items-center justify-center rounded-card bg-navy font-serif text-xl font-bold text-white"
              >
                {org.name.trim().charAt(0).toUpperCase()}
              </span>
            )
          )}
          <div className="min-w-0 flex-1 basis-56 text-sm">
            {org && <p className="font-semibold text-navy">{org.name}</p>}
            {r.byline && <p className="text-muted">{r.byline}</p>}
            <p className="text-muted">
              {r.publishedAt ? (
                <>
                  Published <time dateTime={r.publishedAt}>{formatDate(r.publishedAt)}</time>
                </>
              ) : (
                "Not published yet"
              )}
            </p>
          </div>
          {actions && <div className="flex flex-wrap gap-2 print:hidden">{actions}</div>}
        </div>
      </header>

      {r.coverImageUrl && (
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary resizes on delivery */}
          <img
            src={imageVariant(r.coverImageUrl, "hero")}
            alt={r.coverImageAlt ?? ""}
            className="aspect-[16/9] w-full rounded-card border border-line bg-surface object-cover"
          />
        </figure>
      )}

      <RichTextView html={r.bodyHtml} />

      <section className="space-y-2 rounded-card border border-line bg-surface p-5 sm:p-6">
        <Sub className="text-xl">Media contact</Sub>
        <p className="break-words">
          {/* Drafts shown to the admin or publisher may not have a contact yet. */}
          {r.contactName || (!r.contactEmail && "No media contact given yet.")}
          {r.contactEmail && (
            <>
              <br />
              <a href={`mailto:${r.contactEmail}`}>{r.contactEmail}</a>
            </>
          )}
          {r.contactPhone && (
            <>
              <br />
              <a href={`tel:${r.contactPhone.replace(/[^\d+]/g, "")}`}>{r.contactPhone}</a>
            </>
          )}
        </p>
      </section>

      {r.boilerplate && (
        <section className="space-y-2 border-l-4 border-brand pl-5">
          <Sub className="text-xl">About {org?.name ?? "the organisation"}</Sub>
          <p className="whitespace-pre-line">{r.boilerplate}</p>
          {org?.website && (
            <p>
              <a href={org.website} rel="noopener noreferrer nofollow" target="_blank">
                {org.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
              </a>
            </p>
          )}
        </section>
      )}
    </article>
  );
}
