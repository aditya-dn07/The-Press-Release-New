import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge, Tag } from "@/components/Badge";
import { Card } from "@/components/Card";
import { Eyebrow } from "@/components/Eyebrow";
import { ReleaseArticle } from "@/components/ReleaseArticle";
import { ApiError } from "@/lib/api";
import { requireAdmin, serverGet } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import type { AdminRelease, ReviewDecision } from "@/lib/types";
import { publicReleaseHref, reviewReleaseHref } from "@/lib/urls";
import { ReviewActions } from "./ReviewActions";

export const metadata: Metadata = { title: "Review release" };

const decisionLabel: Record<ReviewDecision, string> = {
  APPROVED: "Approved",
  REJECTED: "Rejected",
  UNPUBLISHED: "Unpublished",
};

const orgStatusLabel = { PENDING: "Pending", VERIFIED: "Verified", SUSPENDED: "Suspended" };

export default async function AdminReleasePage({ params }: PageProps<"/admin/releases/[ref]">) {
  const { ref } = await params;
  await requireAdmin(reviewReleaseHref(ref));
  // Looked up by the code at the end of the address; the title part may be out of date.
  let release: AdminRelease;
  try {
    ({ release } = await serverGet<{ release: AdminRelease }>(
      `/admin/releases/${encodeURIComponent(ref)}`,
    ));
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
  if (ref !== release.ref) redirect(reviewReleaseHref(release.ref));
  const org = release.organisation;

  return (
    <div className="page-container py-10 sm:py-14">
      <div className="space-y-6">
        <p className="text-sm">
          <Link href="/admin">Review queue</Link>
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl sm:text-4xl">Review release</h1>
          <Badge status={release.status} />
          {release.featured && <Tag tone="brand">Featured</Tag>}
          {release.isDemo && <Tag>Demo</Tag>}
        </div>
        <p className="text-sm text-muted">
          {release.submittedAt
            ? `Submitted ${formatDateTime(release.submittedAt)}`
            : `Last changed ${formatDateTime(release.updatedAt)}`}
          {" · "}
          {release.wordCount.toLocaleString("en-NZ")} words
        </p>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <Card className="min-w-0 space-y-4 p-5 sm:p-8">
            <Eyebrow tone="muted">Preview: as readers will see it</Eyebrow>
            <ReleaseArticle
              release={{
                ...release,
                organisation: { name: org.name, logoUrl: org.logoUrl, website: org.website },
              }}
              headingLevel={2}
            />
          </Card>

          <div className="order-first space-y-6 lg:sticky lg:top-6 lg:order-none">
            <Card className="space-y-4">
              <h2 className="text-xl">Decision</h2>
              <ReviewActions
                id={release.id}
                publicPath={release.slug ? publicReleaseHref(org.slug, release.slug) : null}
                status={release.status}
                featured={release.featured}
                organisationVerified={org.status === "VERIFIED"}
              />
            </Card>

            <Card className="space-y-3">
              <h2 className="text-xl">Organisation</h2>
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="font-semibold text-navy">Name</dt>
                  <dd className="break-words">{org.name}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-navy">Status</dt>
                  <dd>{orgStatusLabel[org.status]}</dd>
                </div>
                {org.website && (
                  <div>
                    <dt className="font-semibold text-navy">Website</dt>
                    <dd className="break-words">
                      <a href={org.website} target="_blank" rel="noopener noreferrer nofollow">
                        {org.website.replace(/^https?:\/\//, "")}
                      </a>
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="font-semibold text-navy">Account</dt>
                  <dd className="break-words">
                    {org.owner.name} · {org.owner.email}
                    {org.owner.emailVerifiedAt ? "" : " (email not confirmed)"}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-navy">Joined</dt>
                  <dd>{formatDateTime(org.createdAt)}</dd>
                </div>
              </dl>
              <p className="text-sm">
                <Link href={`/admin/organisations?status=${org.status}`}>Manage organisations</Link>
              </p>
            </Card>

            <Card className="space-y-3">
              <h2 className="text-xl">History</h2>
              {release.reviews.length === 0 ? (
                <p className="text-sm text-muted">No decisions yet.</p>
              ) : (
                <ol className="space-y-3 text-sm">
                  {release.reviews.map((r) => (
                    <li key={r.id} className="space-y-1 border-l-2 border-line pl-3">
                      <p>
                        <span className="font-semibold text-navy">{decisionLabel[r.decision]}</span>{" "}
                        by {r.reviewer.name}
                      </p>
                      <p className="text-muted">{formatDateTime(r.createdAt)}</p>
                      {r.reason && <p className="whitespace-pre-line break-words">{r.reason}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
