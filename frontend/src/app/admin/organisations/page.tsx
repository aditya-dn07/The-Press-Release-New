import type { Metadata } from "next";
import { AdminHeader } from "@/components/AdminHeader";
import { Card } from "@/components/Card";
import { FilterPills } from "@/components/FilterPills";
import { Notice } from "@/components/Notice";
import { requireAdmin, serverGet } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import type { AdminOrganisation, OrganisationStatus } from "@/lib/types";
import { OrganisationActions } from "./OrganisationActions";

export const metadata: Metadata = { title: "Organisations" };

const tabs: { status: OrganisationStatus | null; label: string; empty: string }[] = [
  { status: "PENDING", label: "Waiting for verification", empty: "No organisations are waiting." },
  { status: "VERIFIED", label: "Verified", empty: "No verified organisations." },
  { status: "SUSPENDED", label: "Suspended", empty: "No suspended organisations." },
  { status: null, label: "All", empty: "No organisations yet." },
];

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
        <FilterPills
          label="Filter organisations by status"
          pills={tabs.map((t) => ({
            href: `/admin/organisations?status=${t.status ?? "all"}`,
            label: t.label,
            count: t.status ? counts[t.status] : total,
            active: t === tab,
          }))}
        />
        {items.length === 0 ? (
          <Card className="p-8 text-center">
            <p>{tab.empty}</p>
          </Card>
        ) : (
          <ul className="space-y-3">
            {items.map((o) => (
              <li key={o.id}>
                <Card className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
                  <div className="min-w-0 space-y-1">
                    <h2 className="break-words text-lg sm:text-xl">{o.name}</h2>
                    <p className="text-sm">
                      <span className="font-semibold text-navy">{statusLabel[o.status]}</span>
                      {" · "}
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
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
