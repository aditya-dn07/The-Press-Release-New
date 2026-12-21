import Link from "next/link";
import type { ReactNode } from "react";
import { Tag } from "@/components/Badge";
import { SaveButton } from "@/components/SaveButton";
import { formatDate } from "@/lib/format";
import { imageVariant } from "@/lib/images";
import type { ReleaseCardData } from "@/lib/types";
import { publicReleaseHref } from "@/lib/urls";

/**
 * A release on lists (FR-11): image, title, summary, organisation, industry, region, date.
 * `feature` is the large homepage card: image beside the text from 1024 px.
 */
export function ReleaseCard({
  release: r,
  headingLevel = 3,
  action,
  variant = "standard",
}: {
  release: ReleaseCardData;
  headingLevel?: 2 | 3;
  /** Replaces the Save button (FR-20), e.g. with Remove on the shortlist page. */
  action?: ReactNode;
  variant?: "standard" | "feature";
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const feature = variant === "feature";
  return (
    <article
      className={`lift focus-ring-within group flex h-full flex-col overflow-hidden rounded-card border border-line bg-white shadow-card hover:border-brand-soft ${
        feature ? "lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""
      }`}
    >
      <div className={`relative overflow-hidden bg-surface ${feature ? "lg:h-full" : ""}`}>
        {r.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Cloudinary resizes on delivery
          <img
            src={imageVariant(r.coverImageUrl, feature ? "hero" : "card")}
            alt={r.coverImageAlt ?? ""}
            loading={feature ? "eager" : "lazy"}
            className={`aspect-[16/9] w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] ${
              feature ? "lg:aspect-auto lg:h-full lg:min-h-80" : ""
            }`}
          />
        ) : (
          <div
            aria-hidden="true"
            className={`bg-navy-gradient flex aspect-[16/9] w-full flex-col justify-end gap-2 p-5 ${
              feature ? "lg:aspect-auto lg:h-full lg:min-h-80" : ""
            }`}
          >
            <span className="block h-1 w-12 bg-white" />
            <span className="font-serif text-lg font-bold text-white">{r.industry.name}</span>
          </div>
        )}
      </div>
      <div className={`flex flex-1 flex-col gap-3 ${feature ? "p-6 sm:p-8" : "p-5"}`}>
        <p className="text-xs font-semibold uppercase tracking-label text-brand">
          {r.industry.name} · {r.region.name}
        </p>
        <Heading
          className={`break-words leading-snug ${feature ? "text-2xl sm:text-3xl" : "text-xl"}`}
        >
          <Link
            href={publicReleaseHref(r.organisation.slug, r.slug)}
            className="-my-1 inline-block py-1 text-navy no-underline outline-none group-hover:text-brand hover:underline"
          >
            {r.title}
          </Link>
        </Heading>
        <p className={`text-charcoal ${feature ? "line-clamp-4 text-lg" : "line-clamp-3"}`}>
          {r.summary}
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="min-w-0 text-sm text-muted">
            <span className="font-semibold text-charcoal">{r.organisation.name}</span>
            <br />
            <time dateTime={r.publishedAt}>{formatDate(r.publishedAt)}</time>
          </p>
          <div className="flex items-center gap-2">
            {r.isDemo && <Tag>Demo</Tag>}
            {action ?? <SaveButton releaseId={r.id} title={r.title} />}
          </div>
        </div>
      </div>
    </article>
  );
}

export function ReleaseGrid({
  releases,
  headingLevel,
  renderAction,
}: {
  releases: ReleaseCardData[];
  headingLevel?: 2 | 3;
  renderAction?: (r: ReleaseCardData) => ReactNode;
}) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {releases.map((r) => (
        <li key={r.id}>
          <ReleaseCard release={r} headingLevel={headingLevel} action={renderAction?.(r)} />
        </li>
      ))}
    </ul>
  );
}
