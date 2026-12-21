import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Eyebrow } from "@/components/Eyebrow";
import { ChevronRight, SearchIcon } from "@/components/icons";
import { IndustryIcon } from "@/components/IndustryIcon";
import { ReleaseCard, ReleaseGrid } from "@/components/ReleaseCard";
import { WakingUp } from "@/components/WakingUp";
import { publishHref, siteConfig } from "@/lib/config";
import { LIST_REVALIDATE, loadPublic } from "@/lib/public";
import type { Paged, ReleaseCardData, Taxonomy } from "@/lib/types";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Homepage (FR-10, PRD 4.8): navy hero with search and two actions, the lead featured release
// as a large card, latest releases, industries with counts, how it works, and a call to action
// for publishers.

const steps = [
  {
    title: "Register and prepare",
    text: "Create a publisher account for your organisation and write your release in the editor, with headings, images and tables.",
  },
  {
    title: "Our editors review it",
    text: "We verify each new organisation and check every release against our editorial guidelines before it goes live.",
  },
  {
    title: "Published and found",
    text: "Approved releases get their own page, appear in search and in their industry and region, and are easy to share.",
  },
];

export default async function HomePage() {
  const [featured, latest, taxonomy] = await Promise.all([
    loadPublic<{ items: ReleaseCardData[] }>("/public/featured", LIST_REVALIDATE),
    loadPublic<Paged<ReleaseCardData>>("/public/releases?pageSize=7", LIST_REVALIDATE),
    loadPublic<Taxonomy>("/public/taxonomy", LIST_REVALIDATE),
  ]);
  const backendDown = !featured.ok && !latest.ok && !taxonomy.ok;
  const featuredItems = featured.ok ? featured.data.items : [];
  const [lead, ...moreFeatured] = featuredItems;
  const featuredIds = new Set(featuredItems.map((r) => r.id));
  const latestItems = latest.ok
    ? latest.data.items.filter((r) => !featuredIds.has(r.id)).slice(0, 6)
    : [];

  return (
    <>
      <section aria-labelledby="hero-heading" className="on-navy bg-navy-gradient text-white">
        <div className="page-container grid gap-10 py-14 sm:py-20 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center lg:py-24">
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <span aria-hidden="true" className="block h-1 w-12 bg-white" />
              <p className="text-xs font-semibold uppercase tracking-label text-brand-soft">
                {siteConfig.tagline}
              </p>
            </div>
            <h1 id="hero-heading" className="text-4xl leading-tight text-white sm:text-5xl">
              Press releases from organisations, checked before they are published.
            </h1>
            <p className="max-w-2xl text-lg text-line">
              Share your organisation’s news on an editorial platform built for discovery. Every
              release is reviewed by our editors, and anyone can read, search and share it.
            </p>
            <form
              action="/releases"
              method="get"
              role="search"
              aria-label="Search releases"
              className="max-w-xl"
            >
              <label htmlFor="home-search" className="mb-2 block text-sm font-semibold text-white">
                Search releases
              </label>
              <div className="flex rounded-md bg-white p-1 shadow-lift">
                <input
                  id="home-search"
                  name="q"
                  type="search"
                  maxLength={200}
                  placeholder="Organisation, topic or keyword"
                  className="min-h-11 min-w-0 flex-1 rounded-l bg-white px-3 text-base text-charcoal placeholder:text-muted focus-visible:outline-brand"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center gap-2 rounded bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
                >
                  <SearchIcon />
                  <span className="max-sm:sr-only">Search</span>
                </button>
              </div>
            </form>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/releases"
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-white px-5 text-sm font-semibold text-navy no-underline hover:bg-brand-tint hover:text-navy"
              >
                Browse releases
              </Link>
              <Link
                href={publishHref}
                className="inline-flex min-h-11 items-center justify-center rounded-md border border-white px-5 text-sm font-semibold text-white no-underline hover:bg-white/10 hover:text-white"
              >
                Publish a release
              </Link>
            </div>
          </div>
          <HeroArt />
        </div>
      </section>

      {backendDown && (
        <div className="page-container py-12">
          <WakingUp what="the latest releases" />
        </div>
      )}

      {lead && (
        <section aria-labelledby="featured-heading" className="bg-navy-wash">
          <div className="page-container space-y-8 py-14 sm:py-20">
            <SectionHeading
              id="featured-heading"
              eyebrow="Chosen by our editors"
              title="Featured releases"
              text="Milestones, new ideas and updates, with room for the details behind the headline."
            />
            <ReleaseCard release={lead} variant="feature" />
            {moreFeatured.length > 0 && <ReleaseGrid releases={moreFeatured} />}
          </div>
        </section>
      )}

      {latest.ok && (
        <section aria-labelledby="latest-heading">
          <div className="page-container space-y-8 py-14 sm:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <SectionHeading
                id="latest-heading"
                eyebrow="Just published"
                title="Latest releases"
              />
              <ButtonLink href="/releases" variant="secondary">
                All releases
              </ButtonLink>
            </div>
            {latestItems.length > 0 ? (
              <ReleaseGrid releases={latestItems} />
            ) : latest.data.total > 0 ? (
              <p className="text-charcoal">The newest releases are featured above.</p>
            ) : (
              <EmptyState
                art="documents"
                title="No releases yet"
                action={<ButtonLink href={publishHref}>Publish the first one</ButtonLink>}
              >
                <p>The first releases are on their way. Please check back soon.</p>
              </EmptyState>
            )}
          </div>
        </section>
      )}

      {taxonomy.ok && (
        <section aria-labelledby="industries-heading" className="border-t border-line bg-surface">
          <div className="page-container space-y-8 py-14 sm:py-20">
            <SectionHeading
              id="industries-heading"
              eyebrow="Browse by industry"
              title="Industries"
              text="Follow the sectors that matter to you, or narrow any search by region and date."
            />
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {taxonomy.data.industries.map((industry) => (
                <li key={industry.id}>
                  <Link
                    href={`/releases?industry=${industry.slug}`}
                    className="lift group flex h-full min-h-16 items-center gap-4 rounded-card border border-line bg-white px-4 py-3 no-underline shadow-card hover:border-brand-soft"
                  >
                    <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                      <IndustryIcon slug={industry.slug} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-navy group-hover:text-brand">
                        {industry.name}
                      </span>
                      {industry.count !== undefined && (
                        <span className="block text-sm text-muted">
                          {industry.count === 0
                            ? "No releases yet"
                            : `${industry.count.toLocaleString("en-NZ")} ${industry.count === 1 ? "release" : "releases"}`}
                        </span>
                      )}
                    </span>
                    <ChevronRight />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section aria-labelledby="steps-heading" className="border-t border-line">
        <div className="page-container space-y-10 py-14 sm:py-20">
          <SectionHeading
            id="steps-heading"
            eyebrow="How it works"
            title="From draft to published in three steps"
          />
          <ol className="grid gap-6 md:grid-cols-3">
            {steps.map((step, i) => (
              <li
                key={step.title}
                className="relative space-y-3 rounded-card border border-line bg-white p-6 shadow-card"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex size-11 items-center justify-center rounded-full bg-navy font-serif text-lg font-bold text-white"
                >
                  {i + 1}
                </span>
                <h3 className="text-xl">{step.title}</h3>
                <p className="text-charcoal">{step.text}</p>
              </li>
            ))}
          </ol>
          <p>
            <Link
              href="/how-it-works"
              className="inline-flex min-h-11 items-center gap-1 font-semibold"
            >
              More about how it works
              <ChevronRight className="size-4 shrink-0" />
            </Link>
          </p>
        </div>
      </section>

      <section aria-labelledby="publish-heading" className="on-navy bg-navy-gradient text-white">
        <div className="page-container flex flex-col gap-6 py-14 sm:py-20 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-label text-brand-soft">
              For publishers
            </p>
            <h2 id="publish-heading" className="text-3xl text-white sm:text-4xl">
              Ready to share your story?
            </h2>
            <p className="text-lg text-line">
              Prepare your release and submit it to our editorial team. Once approved, it is
              published here with its own page, for anyone to find.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href={publishHref}
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-white px-5 text-sm font-semibold text-navy no-underline hover:bg-brand-tint hover:text-navy"
            >
              Publish a release
            </Link>
            <Link
              href="/pricing"
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-white px-5 text-sm font-semibold text-white no-underline hover:bg-white/10 hover:text-white"
            >
              See pricing
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

function SectionHeading({
  id,
  eyebrow,
  title,
  text,
}: {
  id: string;
  eyebrow: string;
  title: string;
  text?: string;
}) {
  return (
    <div className="space-y-2">
      <Eyebrow tone="muted">{eyebrow}</Eyebrow>
      <h2 id={id} className="text-3xl sm:text-4xl">
        {title}
      </h2>
      {text && <p className="max-w-2xl text-charcoal">{text}</p>}
    </div>
  );
}

/** Decorative stack of release sheets with a "checked" seal, drawn in the brand tints. */
function HeroArt() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 360 280"
      className="mx-auto hidden w-full max-w-sm lg:block"
      fill="none"
    >
      <rect
        x="70"
        y="20"
        width="220"
        height="230"
        rx="10"
        fill="#0a2d6e"
        stroke="#c7d7f2"
        strokeOpacity="0.4"
        strokeWidth="2"
        transform="rotate(6 180 135)"
      />
      <rect x="60" y="30" width="220" height="230" rx="10" fill="#ffffff" />
      <rect x="84" y="56" width="60" height="6" rx="3" fill="#0046b6" />
      <rect x="84" y="78" width="160" height="12" rx="3" fill="#001e50" />
      <rect x="84" y="98" width="120" height="12" rx="3" fill="#001e50" />
      <rect x="84" y="126" width="170" height="6" rx="3" fill="#d9dee7" />
      <rect x="84" y="142" width="160" height="6" rx="3" fill="#d9dee7" />
      <rect x="84" y="158" width="168" height="6" rx="3" fill="#d9dee7" />
      <rect x="84" y="174" width="110" height="6" rx="3" fill="#d9dee7" />
      <rect x="84" y="200" width="80" height="34" rx="4" fill="#e6eefb" />
      <circle cx="272" cy="214" r="34" fill="#0046b6" />
      <path
        d="M257 214l10 10 20-22"
        stroke="#ffffff"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
