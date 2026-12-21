import Link from "next/link";
import type { ReactNode } from "react";
import { Tag } from "@/components/Badge";
import { SaveButton } from "@/components/SaveButton";
import { formatDate } from "@/lib/format";
import { imageVariant } from "@/lib/images";
import type { ReleaseCardData } from "@/lib/types";
import { publicReleaseHref } from "@/lib/urls";

/** A release on lists (FR-11): image, title, summary, organisation, industry, region, date. */
export function ReleaseCard({
  release: r,
  headingLevel = 3,
  action,
}: {
  release: ReleaseCardData;
  headingLevel?: 2 | 3;
  /** Replaces the Save button (FR-20), e.g. with Remove on the shortlist page. */
  action?: ReactNode;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-card border border-line bg-white">
      {r.coverImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- Cloudinary resizes on delivery
        <img
          src={imageVariant(r.coverImageUrl, "card")}
          alt={r.coverImageAlt ?? ""}
          loading="lazy"
          className="aspect-[16/9] w-full border-b border-line bg-surface object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex aspect-[16/9] w-full flex-col justify-end gap-2 border-b border-line bg-surface p-5"
        >
          <span className="block h-1 w-12 bg-brand" />
          <span className="font-serif text-lg font-bold text-navy">{r.industry.name}</span>
        </div>
      )}
      <div className="flex flex-1 flex-col gap-3 p-5">
        <p className="text-xs font-semibold uppercase tracking-label text-brand">
          {r.industry.name} · {r.region.name}
        </p>
        <Heading className="break-words text-xl leading-snug">
          <Link
            href={publicReleaseHref(r.organisation.slug, r.slug)}
            className="-my-1 inline-block py-1 text-navy no-underline hover:text-brand hover:underline"
          >
            {r.title}
          </Link>
        </Heading>
        <p className="line-clamp-3 text-charcoal">{r.summary}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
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
