import type { Metadata } from "next";
import Link from "next/link";
import { AccentBar } from "@/components/AccentBar";
import { Button, ButtonLink } from "@/components/Button";
import { Card } from "@/components/Card";
import { Eyebrow } from "@/components/Eyebrow";
import { Input } from "@/components/Field";
import { ChevronRight } from "@/components/icons";
import { ReleaseGrid } from "@/components/ReleaseCard";
import { WakingUp } from "@/components/WakingUp";
import { publishHref, siteConfig } from "@/lib/config";
import { LIST_REVALIDATE, loadPublic } from "@/lib/public";
import type { Paged, ReleaseCardData, Taxonomy } from "@/lib/types";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Homepage (FR-10): hero with search, featured releases, latest releases, industries, and a
// call to action for publishers.

export default async function HomePage() {
  const [featured, latest, taxonomy] = await Promise.all([
    loadPublic<{ items: ReleaseCardData[] }>("/public/featured", LIST_REVALIDATE),
    loadPublic<Paged<ReleaseCardData>>("/public/releases?pageSize=6", LIST_REVALIDATE),
    loadPublic<Taxonomy>("/public/taxonomy", LIST_REVALIDATE),
  ]);
  const backendDown = !featured.ok && !latest.ok && !taxonomy.ok;
  const featuredIds = new Set(featured.ok ? featured.data.items.map((r) => r.id) : []);
  const latestItems = latest.ok ? latest.data.items.filter((r) => !featuredIds.has(r.id)) : [];

  return (
    <>
      <section className="page-container py-12 sm:py-20">
        <div className="max-w-3xl space-y-6">
          <div className="flex items-center gap-4">
            <AccentBar />
            <Eyebrow>{siteConfig.tagline}</Eyebrow>
          </div>
          <h1 className="text-4xl leading-tight sm:text-5xl">
            Press releases from organisations, checked before they are published.
          </h1>
          <p className="max-w-2xl text-lg text-charcoal">
            Share your organisation’s news on an editorial platform built for discovery. Every
            release is reviewed by our editors, and anyone can read, search and share it.
          </p>
          <form action="/releases" method="get" role="search" aria-label="Search releases">
            <label htmlFor="home-search" className="mb-1.5 block text-sm font-semibold text-navy">
              Search releases
            </label>
            <div className="flex max-w-xl flex-col gap-3 sm:flex-row">
              <Input
                id="home-search"
                name="q"
                type="search"
                maxLength={200}
                placeholder="Organisation, topic or keyword"
                className="sm:flex-1"
              />
              <Button type="submit">Search</Button>
            </div>
          </form>
        </div>
      </section>

      {backendDown && (
        <div className="page-container pb-12">
          <WakingUp what="the latest releases" />
        </div>
      )}

      {featured.ok && featured.data.items.length > 0 && (
        <section aria-labelledby="featured-heading" className="border-t border-line bg-surface">
          <div className="page-container space-y-8 py-12 sm:py-16">
            <div className="space-y-2">
              <Eyebrow tone="muted">Chosen by our editors</Eyebrow>
              <h2 id="featured-heading" className="text-3xl">
                Featured releases
              </h2>
              <p className="max-w-2xl text-charcoal">
                Milestones, new ideas and updates, with room for the details behind the headline.
              </p>
            </div>
            <ReleaseGrid releases={featured.data.items} />
          </div>
        </section>
      )}

      {latest.ok && (
        <section aria-labelledby="latest-heading" className="border-t border-line">
          <div className="page-container space-y-8 py-12 sm:py-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2">
                <Eyebrow tone="muted">Just published</Eyebrow>
                <h2 id="latest-heading" className="text-3xl">
                  Latest releases
                </h2>
              </div>
              <ButtonLink href="/releases" variant="secondary">
                All releases
              </ButtonLink>
            </div>
            {latestItems.length > 0 ? (
              <ReleaseGrid releases={latestItems} />
            ) : (
              <Card className="p-8 text-center">
                <p>
                  {latest.data.total > 0
                    ? "The newest releases are featured above."
                    : "No releases have been published yet. Please check back soon."}
                </p>
              </Card>
            )}
          </div>
        </section>
      )}

      {taxonomy.ok && (
        <section aria-labelledby="industries-heading" className="border-t border-line bg-surface">
          <div className="page-container space-y-8 py-12 sm:py-16">
            <div className="space-y-2">
              <Eyebrow tone="muted">Browse by industry</Eyebrow>
              <h2 id="industries-heading" className="text-3xl">
                Industries
              </h2>
              <p className="max-w-2xl text-charcoal">
                Follow the sectors that matter to you, or narrow any search by region and date.
              </p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {taxonomy.data.industries.map((industry) => (
                <li key={industry.id}>
                  <Link
                    href={`/releases?industry=${industry.slug}`}
                    className="group block h-full rounded-card no-underline"
                  >
                    <Card className="flex h-full items-center justify-between gap-3 py-4 transition-colors group-hover:border-brand">
                      <span className="font-semibold text-navy">{industry.name}</span>
                      <ChevronRight />
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section aria-labelledby="publish-heading" className="on-navy bg-navy text-white">
        <div className="page-container flex flex-col gap-6 py-12 sm:py-16 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl space-y-3">
            <h2 id="publish-heading" className="text-3xl text-white">
              Ready to share your story?
            </h2>
            <p className="text-line">
              Prepare your release and submit it to our editorial team. Once approved, it is
              published here with its own page, for anyone to find.
            </p>
          </div>
          <Link
            href={publishHref}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md border border-white px-5 py-2.5 text-sm font-semibold text-white no-underline hover:bg-navy-dark hover:text-white"
          >
            Publish a release
          </Link>
        </div>
      </section>
    </>
  );
}
