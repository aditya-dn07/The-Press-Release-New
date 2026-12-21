import type { Metadata } from "next";
import { AdminHeader } from "@/components/AdminHeader";
import { EmptyState } from "@/components/EmptyState";
import { Notice } from "@/components/Notice";
import { StatusSummary, type StatusCard } from "@/components/StatusSummary";
import { requireAdmin, serverGet } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import type { AdminOrganisation, OrganisationStatus } from "@/lib/types";
import { OrganisationActions } from "./OrganisationActions";

export const metadata: Metadata = { title: "Organisations" };

const tabs: {
  status: OrganisationStatus | null;
  label: string;
  empty: string;
  tone: StatusCard["tone"];
}[] = [
  {
    status: "PENDING",
    label: "Waiting for verification",
    empty: "No organisations are waiting",
    tone: "pending",
  },
  { status: "VERIFIED", label: "Verified", empty: "No verified organisations", tone: "published" },
  {
    status: "SUSPENDED",
    label: "Suspended",
    empty: "No suspended organisations",
    tone: "rejected",
  },
  { status: null, label: "All", empty: "No organisations yet", tone: "all" },
];

const statusClass: Record<OrganisationStatus, string> = {
  PENDING: "border-warning bg-warning text-white",
  VERIFIED: "border-success bg-success text-white",
  SUSPENDED: "border-danger bg-danger text-white",
};

const doneText: Record<string, string> = {
  verify: "is verified. The publisher has been emailed and can now submit releases.",
  suspend: "is suspended. Its releases are hidden and it cannot submit.",
  reactivate: "is active again.",
};

const statusLabel: Record<OrganisationStatus, string> = {
  PENDING: "Pending",
  VERIFIED: "Verified",
  SUSPENDED: "Suspended",
};

export default async function AdminOrganisationsPage({
  searchParams,
}: PageProps<"/admin/organisations">) {
  await requireAdmin("/admin/organisations");
  const params = await searchParams;
  const tab =
    params.status === "all"
      ? tabs[3]
      : (tabs.find((t) => t.status && t.status === params.status) ?? tabs[0]);
  const { items, counts } = await serverGet<{
    items: AdminOrganisation[];
    counts: Record<OrganisationStatus, number>;
  }>(`/admin/organisations${tab.status ? `?status=${tab.status}` : ""}`);
  const total = counts.PENDING + counts.VERIFIED + counts.SUSPENDED;

  return (
    <div className="page-container py-10 sm:py-14">
      <div className="space-y-8">
        <AdminHeader
          title="Organisations"
          intro="Verify new organisations so they can submit releases. Suspending one hides its releases."
          section="organisations"
        />
        {typeof params.done === "string" &&
          doneText[params.done] &&
          typeof params.org === "string" && (
            <Notice tone="success" title={`${params.org.slice(0, 120)} ${doneText[params.done]}`} />
          )}
        <StatusSummary
          label="Filter organisations by status"
          cards={tabs.map((t) => ({
            href: `/admin/organisations?status=${t.status ?? "all"}`,
            label: t.label,
            count: t.status ? counts[t.status] : total,
            active: t === tab,
            tone: t.tone,
          }))}
        />
        {items.length === 0 ? (
          <EmptyState art={tab.status === "PENDING" ? "inbox" : "documents"} title={tab.empty}>
            {tab.status === "PENDING" && (
              <p>New publishers appear here after they register, oldest first.</p>
            )}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white shadow-card">
            {items.map((o) => (
              <li
                key={o.id}
                className="grid gap-4 px-5 py-4 transition-colors hover:bg-navy-wash md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="break-words text-lg leading-snug">{o.name}</h2>
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-label ${statusClass[o.status]}`}
                    >
                      {statusLabel[o.status]}
                    </span>
                  </div>
                  <p className="text-sm text-charcoal">
                    {o.releaseCount} {o.releaseCount === 1 ? "release" : "releases"} · Joined{" "}
                    {formatDateTime(o.createdAt)}
                  </p>
                  <p className="break-words text-sm text-muted">
                    {o.owner.name} · {o.owner.email}
                    {o.owner.emailVerified ? "" : " (email not confirmed)"}
                  </p>
                  {o.website && (
                    <p className="break-words text-sm">
                      <a href={o.website} target="_blank" rel="noopener noreferrer nofollow">
                        {o.website.replace(/^https?:\/\//, "")}
                      </a>
                    </p>
                  )}
                </div>
                <OrganisationActions id={o.id} name={o.name} status={o.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
