import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeader } from "@/components/AdminHeader";
import { Badge, Tag } from "@/components/Badge";
import { Card } from "@/components/Card";
import { FilterPills } from "@/components/FilterPills";
import { Notice } from "@/components/Notice";
import { requireAdmin, serverGet } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import type { AdminReleaseListItem, ReleaseStatus } from "@/lib/types";
import { reviewReleaseHref } from "@/lib/urls";

export const metadata: Metadata = { title: "Review queue" };

const tabs: { status: ReleaseStatus; label: string; empty: string }[] = [
  { status: "PENDING", label: "Waiting for review", empty: "Nothing is waiting for review." },
  { status: "PUBLISHED", label: "Published", empty: "No published releases." },
  { status: "REJECTED", label: "Rejected", empty: "No rejected releases." },
  { status: "WITHDRAWN", label: "Withdrawn", empty: "No withdrawn releases." },
];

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
          intro="Releases waiting for review are listed oldest first."
          section="releases"
        />
        {done && <Notice tone="success" title={done} />}
        <FilterPills
          label="Filter releases by status"
          pills={tabs.map((t) => ({
            href: t.status === "PENDING" ? "/admin" : `/admin?status=${t.status}`,
            label: t.label,
            count: counts[t.status],
            active: t.status === tab.status,
          }))}
        />
        {items.length === 0 ? (
          <Card className="p-8 text-center">
            <p>{tab.empty}</p>
          </Card>
        ) : (
          <ul className="space-y-3">
            {items.map((r) => (
              <li key={r.id}>
                <Card className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <h2 className="break-words text-lg leading-snug sm:text-xl">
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
                  <div className="flex flex-wrap gap-2">
                    {r.featured && <Tag tone="brand">Featured</Tag>}
                    {r.isDemo && <Tag>Demo</Tag>}
                    <Badge status={r.status} />
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
