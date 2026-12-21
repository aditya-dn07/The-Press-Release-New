import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginUrl } from "@/lib/portals";
import { AccentBar } from "@/components/AccentBar";
import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { ReleaseCard } from "@/components/ReleaseCard";
import { getCurrentUser, serverGet } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { ReleaseCardData } from "@/lib/types";
import { RemoveButton } from "./RemoveButton";

export const metadata: Metadata = { title: "Your shortlist", robots: { index: false } };

type Item =
  | { releaseId: string; savedAt: string; available: true; release: ReleaseCardData }
  | { releaseId: string; savedAt: string; available: false; title: string };

export default async function ShortlistPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginUrl("/shortlist"));
  const { items, max } = await serverGet<{ items: Item[]; max: number }>("/me/shortlist");

  return (
    <div className="page-container py-10 sm:py-14">
      <div className="space-y-8">
        <div className="space-y-3">
          <AccentBar />
          <h1 className="text-3xl sm:text-4xl">Your shortlist</h1>
          <p className="text-charcoal">
            {items.length === 0
              ? "Releases you save appear here."
              : `${items.length} saved ${items.length === 1 ? "release" : "releases"}, newest saved first. You can keep up to ${max}.`}
          </p>
        </div>

        {items.length === 0 ? (
          <EmptyState
            art="bookmark"
            title="Nothing saved yet"
            action={<ButtonLink href="/releases">Browse releases</ButtonLink>}
          >
            <p>Use the Save button on any release to keep it here for later.</p>
          </EmptyState>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <li key={item.releaseId}>
                {item.available ? (
                  <ReleaseCard
                    release={item.release}
                    headingLevel={2}
                    action={<RemoveButton releaseId={item.releaseId} title={item.release.title} />}
                  />
                ) : (
                  <article className="flex h-full flex-col gap-3 rounded-card border border-line bg-surface p-5">
                    <p className="text-xs font-semibold uppercase tracking-label text-muted">
                      No longer available
                    </p>
                    <h2 className="break-words text-xl leading-snug text-muted">{item.title}</h2>
                    <p className="text-sm text-charcoal">
                      This release has been taken down, so it can no longer be read.
                    </p>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
                      <p className="text-sm text-muted">Saved {formatDate(item.savedAt)}</p>
                      <RemoveButton releaseId={item.releaseId} title={item.title} />
                    </div>
                  </article>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
