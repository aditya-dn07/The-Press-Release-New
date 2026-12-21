import type { Metadata } from "next";
import Link from "next/link";
import { AccentBar } from "@/components/AccentBar";
import { Badge } from "@/components/Badge";
import { ButtonLink } from "@/components/Button";
import { Card } from "@/components/Card";
import { FilterPills } from "@/components/FilterPills";
import { Notice } from "@/components/Notice";
import { requirePublisher, serverGet } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import type { ReleaseListItem, ReleaseStatus } from "@/lib/types";
import { ReleaseRowActions } from "./ReleaseRowActions";
import { editReleaseHref } from "@/lib/urls";

export const metadata: Metadata = { title: "Your releases" };

const filters: { status: ReleaseStatus | null; label: string }[] = [
  { status: null, label: "All" },
  { status: "DRAFT", label: "Drafts" },
  { status: "PENDING", label: "Pending review" },
  { status: "PUBLISHED", label: "Published" },
  { status: "REJECTED", label: "Rejected" },
  { status: "WITHDRAWN", label: "Withdrawn" },
];

const emptyText: Record<string, string> = {
  all: "You have not written a release yet.",
  DRAFT: "No drafts.",
  PENDING: "Nothing is waiting for review.",
  PUBLISHED: "No published releases yet.",
  REJECTED: "No rejected releases.",
  WITHDRAWN: "No withdrawn releases.",
};

function statusLine(r: ReleaseListItem) {
  if (r.status === "PUBLISHED" && r.publishedAt)
    return `Published ${formatDateTime(r.publishedAt)}`;
  if (r.status === "PENDING" && r.submittedAt) return `Submitted ${formatDateTime(r.submittedAt)}`;
  return `Last changed ${formatDateTime(r.updatedAt)}`;
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requirePublisher("/dashboard");
  const params = await searchParams;
  const status = filters.find((f) => f.status && f.status === params.status)?.status ?? null;
  const { items, counts } = await serverGet<{
    items: ReleaseListItem[];
    counts: Record<ReleaseStatus, number>;
  }>(`/releases${status ? `?status=${status}` : ""}`);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const org = user.organisation;

  return (
    <div className="page-container py-10 sm:py-14">
      <div className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-3">
            <AccentBar />
            <h1 className="text-3xl sm:text-4xl">Your releases</h1>
            <p className="text-muted">
              {org.name} · <Link href="/dashboard/organisation">Organisation profile</Link>
            </p>
          </div>
          <ButtonLink href="/dashboard/releases/new">New release</ButtonLink>
        </div>

        {params.submitted && (
          <Notice tone="success" title="Submitted for review.">
            We will check your release and email you when it is published or if anything needs
            changing.
          </Notice>
        )}
        {params.deleted && <Notice tone="success" title="Draft deleted." />}
        {org.status === "PENDING" && (
          <Notice tone="info" title="Your organisation is waiting for verification">
            You can write and save drafts now. Submitting for review opens once our team has
            verified {org.name}.
          </Notice>
        )}
        {org.status === "SUSPENDED" && (
          <Notice tone="error" title="Your organisation is suspended">
            Your releases are hidden and new releases cannot be submitted. Please contact us.
          </Notice>
        )}

        <FilterPills
          label="Filter releases by status"
          pills={filters.map((f) => ({
            href: f.status ? `/dashboard?status=${f.status}` : "/dashboard",
            label: f.label,
            count: f.status ? counts[f.status] : total,
            active: f.status === status,
          }))}
        />

        {items.length === 0 ? (
          <Card className="space-y-4 p-8 text-center">
            <p>{emptyText[status ?? "all"]}</p>
            {total === 0 && (
              <p className="text-sm text-muted">
                Start with <Link href="/dashboard/releases/new">a new release</Link>. You can save
                it as a draft and come back to it.
              </p>
            )}
          </Card>
        ) : (
          <ul className="space-y-3">
            {items.map((r) => (
              <li key={r.id}>
                <Card className="space-y-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <h2 className="text-lg leading-snug sm:text-xl">
                        <Link
                          href={editReleaseHref(r.ref)}
                          className="-my-2.5 inline-block py-2.5 text-navy hover:text-brand"
                        >
                          {r.title || "Untitled draft"}
                        </Link>
                      </h2>
                      <p className="text-sm text-muted">
                        {r.industry.name} · {r.region.name} · {r.wordCount.toLocaleString("en-NZ")}{" "}
                        words · {statusLine(r)}
                      </p>
                    </div>
                    <Badge status={r.status} />
                  </div>
                  {r.status === "REJECTED" && (
                    <Notice tone="error" title="Changes requested by our team">
                      {r.rejectionReason ?? "No reason was given."} Edit the release to fix it, then
                      submit it again.
                    </Notice>
                  )}
                  <ReleaseRowActions
                    releaseRef={r.ref}
                    id={r.id}
                    title={r.title || "Untitled draft"}
                    status={r.status}
                  />
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
