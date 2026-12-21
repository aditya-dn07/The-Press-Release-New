import type { Metadata } from "next";
import { AccentBar } from "@/components/AccentBar";
import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Filters, type ArchiveFilters } from "@/components/Filters";
import { Notice } from "@/components/Notice";
import { Pagination } from "@/components/Pagination";
import { ReleaseGrid } from "@/components/ReleaseCard";
import { WakingUp } from "@/components/WakingUp";
import { siteConfig } from "@/lib/config";
import { LIST_REVALIDATE, loadPublic } from "@/lib/public";
import type { Paged, ReleaseCardData, Taxonomy } from "@/lib/types";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9-]{1,100}$/;

function one(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
}

/** Reads the filters from the URL, dropping anything malformed. */
function readFilters(params: Record<string, string | string[] | undefined>) {
  const values: ArchiveFilters = {
    q: one(params.q).slice(0, 200),
    industry: SLUG.test(one(params.industry)) ? one(params.industry) : "",
    region: SLUG.test(one(params.region)) ? one(params.region) : "",
    from: DAY.test(one(params.from)) ? one(params.from) : "",
    to: DAY.test(one(params.to)) ? one(params.to) : "",
    sort: one(params.sort) === "oldest" ? "oldest" : "newest",
  };
  let dateProblem = false;
  if (values.from && values.to && values.from > values.to) {
    values.to = "";
    dateProblem = true;
  }
  const page = Math.max(1, Math.min(10_000, Number.parseInt(one(params.page), 10) || 1));
  return { values, page, dateProblem };
}

function queryString(values: ArchiveFilters, page = 1) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(values))
    if (v && !(k === "sort" && v === "newest")) qs.set(k, v);
  if (page > 1) qs.set("page", String(page));
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export async function generateMetadata({
  searchParams,
}: PageProps<"/releases">): Promise<Metadata> {
  const { values, page } = readFilters(await searchParams);
  const filtered = Boolean(
    values.q || values.industry || values.region || values.from || values.to,
  );
  return {
    title: values.q ? `Search: ${values.q}` : "Press releases",
    description: `Browse and search press releases on ${siteConfig.name}, filtered by industry, region and date.`,
    alternates: { canonical: `/releases${page > 1 && !filtered ? `?page=${page}` : ""}` },
    // Filtered and searched result pages are not worth indexing; the plain list is.
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function ArchivePage({ searchParams }: PageProps<"/releases">) {
  const { values, page, dateProblem } = readFilters(await searchParams);
  const apiQuery = queryString(values, page);
  const [taxonomy, results] = await Promise.all([
    loadPublic<Taxonomy>("/public/taxonomy", LIST_REVALIDATE),
    loadPublic<Paged<ReleaseCardData>>(
      `/public/releases${apiQuery ? `${apiQuery}&` : "?"}pageSize=12`,
      LIST_REVALIDATE,
    ),
  ]);
  const filtered = Boolean(
    values.q || values.industry || values.region || values.from || values.to,
  );
  const industryName =
    taxonomy.ok && taxonomy.data.industries.find((i) => i.slug === values.industry)?.name;
  const regionName =
    taxonomy.ok && taxonomy.data.regions.find((r) => r.slug === values.region)?.name;

  return (
    <div className="page-container py-10 sm:py-14">
      <div className="space-y-8">
        <div className="space-y-3">
          <AccentBar />
          <h1 className="text-3xl sm:text-4xl">Press releases</h1>
          <p className="max-w-2xl text-charcoal">
            Every release is checked by our editors before it is published.
          </p>
        </div>

        {taxonomy.ok && <Filters values={values} taxonomy={taxonomy.data} />}
        {dateProblem && (
          <Notice tone="error" title="The end date was before the start date">
            We searched from the start date onwards instead.
          </Notice>
        )}

        {!results.ok ? (
          <WakingUp what="the releases" />
        ) : (
          <section aria-labelledby="results-heading" className="space-y-6">
            <h2 id="results-heading" className="text-xl" aria-live="polite">
              {results.data.total === 0
                ? "No releases found"
                : `${results.data.total.toLocaleString("en-NZ")} ${results.data.total === 1 ? "release" : "releases"}`}
              {industryName ? ` in ${industryName}` : ""}
              {regionName ? ` · ${regionName}` : ""}
              {values.q ? ` matching “${values.q}”` : ""}
            </h2>
            {results.data.items.length === 0 ? (
              <EmptyState
                art={filtered ? "search" : "documents"}
                headingLevel={3}
                title={filtered ? "Nothing matches yet" : "No releases yet"}
                action={
                  filtered && (
                    <ButtonLink href="/releases" variant="secondary">
                      See all releases
                    </ButtonLink>
                  )
                }
              >
                <p>
                  {filtered
                    ? page > 1
                      ? "There are no more results on this page."
                      : "Try fewer words, another industry or region, or a wider date range."
                    : "No releases have been published yet. Please check back soon."}
                </p>
              </EmptyState>
            ) : (
              <ReleaseGrid releases={results.data.items} headingLevel={3} />
            )}
            <Pagination
              page={results.data.page}
              totalPages={results.data.totalPages}
              hrefFor={(p) => `/releases${queryString(values, p)}`}
            />
          </section>
        )}
      </div>
    </div>
  );
}
