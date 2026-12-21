import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeader } from "@/components/AdminHeader";
import { Badge, Tag } from "@/components/Badge";
import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Notice } from "@/components/Notice";
import { StatusSummary, type StatusCard } from "@/components/StatusSummary";
import { ageOf } from "@/lib/age";
import { requireAdmin, serverGet } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import type { AdminReleaseListItem, ReleaseStatus } from "@/lib/types";
import { reviewReleaseHref } from "@/lib/urls";

export const metadata: Metadata = { title: "Review queue" };

const tabs: {
  status: ReleaseStatus;
  label: string;
  empty: string;
  tone: StatusCard["tone"];
}[] = [
  {
    status: "PENDING",
    label: "Waiting for review",
    empty: "Nothing is waiting for review",
    tone: "pending",
  },
  { status: "PUBLISHED", label: "Published", empty: "No published releases", tone: "published" },
  { status: "REJECTED", label: "Rejected", empty: "No rejected releases", tone: "rejected" },
  { status: "WITHDRAWN", label: "Withdrawn", empty: "No withdrawn releases", tone: "withdrawn" },
];

/** Releases waiting longer than this are marked, so the oldest get attention first. */
const SLOW_DAYS = 2;

function when(r: AdminReleaseListItem) {
  if (r.status === "PENDING" && r.submittedAt) return `Submitted ${formatDateTime(r.submittedAt)}`;
  if (r.status === "PUBLISHED" && r.publishedAt)
    return `Published ${formatDateTime(r.publishedAt)}`;
  return `Changed ${formatDateTime(r.updatedAt)}`;
}

const messages: Record<string, string> = {
  approved: "Release approved and published. The publisher has been emailed.",
  rejected: "Release rejected. The publisher has been emailed the reason.",
};

export default async function AdminQueuePage({ searchParams }: PageProps<"/admin">) {
  await requireAdmin("/admin");
  const params = await searchParams;
  const tab = tabs.find((t) => t.status === params.status) ?? tabs[0];
  const { items, counts } = await serverGet<{
    items: AdminReleaseListItem[];
    counts: Record<ReleaseStatus, number>;
  }>(`/admin/releases?status=${tab.status}`);
  const done = typeof params.done === "string" ? messages[params.done] : undefined;

  return (
    <div className="page-container py-10 sm:py-14">
      <div className="space-y-8">
        <AdminHeader
          title="Review queue"
          intro={
            tab.status === "PENDING"
              ? "Releases waiting for review, oldest first. Open one to approve or reject it."
              : `${tab.label} releases, newest first.`
          }
          section="releases"
        />
        {done && <Notice tone="success" title={done} />}
        <StatusSummary
          label="Filter releases by status"
          cards={tabs.map((t) => ({
            href: t.status === "PENDING" ? "/admin" : `/admin?status=${t.status}`,
            label: t.label,
            count: counts[t.status],
            active: t.status === tab.status,
            tone: t.tone,
          }))}
        />
        {items.length === 0 ? (
          <EmptyState art={tab.status === "PENDING" ? "inbox" : "documents"} title={tab.empty}>
            {tab.status === "PENDING" && (
              <p>New submissions appear here, oldest first. Time for a cup of tea.</p>
            )}
          </EmptyState>
        ) : (
          <div className="overflow-hidden rounded-card border border-line bg-white shadow-card">
            <div
              aria-hidden="true"
              className="hidden grid-cols-[minmax(0,1fr)_9rem_8rem] gap-4 border-b border-line bg-surface px-5 py-2.5 text-xs font-semibold uppercase tracking-label text-muted md:grid"
            >
              <span>Release</span>
              <span>{tab.status === "PENDING" ? "Waiting" : "Status"}</span>
              <span className="text-right">Action</span>
            </div>
            <ul className="divide-y divide-line">
              {items.map((r) => {
                const age = r.status === "PENDING" && r.submittedAt ? ageOf(r.submittedAt) : null;
                return (
                  <li
                    key={r.id}
                    className="grid gap-3 px-5 py-4 transition-colors hover:bg-navy-wash md:grid-cols-[minmax(0,1fr)_9rem_8rem] md:items-center md:gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <h2 className="break-words text-lg leading-snug">
                        <Link
                          href={reviewReleaseHref(r.ref)}
                          className="-my-2.5 inline-block py-2.5 text-navy hover:text-brand"
                        >
                          {r.title || "Untitled"}
                        </Link>
                      </h2>
                      <p className="text-sm text-muted">
                        {r.organisation.name} · {r.industry.name} · {r.region.name} · {when(r)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge status={r.status} />
                      {age && (
                        <span
                          className={`text-sm ${age.days >= SLOW_DAYS ? "font-semibold text-warning" : "text-muted"}`}
                        >
                          {age.days === 0 ? "Since today" : `Waiting ${age.label}`}
                        </span>
                      )}
                      {r.featured && <Tag tone="brand">Featured</Tag>}
                      {r.isDemo && <Tag>Demo</Tag>}
                    </div>
                    <div className="md:text-right">
                      <ButtonLink
                        href={reviewReleaseHref(r.ref)}
                        variant={r.status === "PENDING" ? "primary" : "secondary"}
                        aria-label={`${r.status === "PENDING" ? "Review" : "Open"} ${r.title || "Untitled"}`}
                      >
                        {r.status === "PENDING" ? "Review" : "Open"}
                      </ButtonLink>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
