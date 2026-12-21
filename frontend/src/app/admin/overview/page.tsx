import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AdminHeader } from "@/components/AdminHeader";
import { Tag } from "@/components/Badge";
import { EmptyState } from "@/components/EmptyState";
import { ageOf } from "@/lib/age";
import { requireAdmin, serverGet } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { AdminOverview, OrganisationStatus, ReleaseStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Admin overview" };

const nz = (n: number) => n.toLocaleString("en-NZ");
const plural = (n: number, one: string, many = `${one}s`) => `${nz(n)} ${n === 1 ? one : many}`;

const orgStatus: Record<OrganisationStatus, { label: string; className: string }> = {
  VERIFIED: { label: "Verified", className: "border-success bg-success text-white" },
  PENDING: { label: "Pending", className: "border-warning bg-warning text-white" },
  SUSPENDED: { label: "Suspended", className: "border-danger bg-danger text-white" },
};

const releaseRows: { status: ReleaseStatus; label: string; bar: string; href: string }[] = [
  { status: "PUBLISHED", label: "Published", bar: "bg-success", href: "/admin?status=PUBLISHED" },
  { status: "PENDING", label: "Waiting for review", bar: "bg-warning", href: "/admin" },
  { status: "DRAFT", label: "Drafts", bar: "bg-muted", href: "" },
  { status: "REJECTED", label: "Rejected", bar: "bg-danger", href: "/admin?status=REJECTED" },
  { status: "WITHDRAWN", label: "Withdrawn", bar: "bg-line", href: "/admin?status=WITHDRAWN" },
];

/** Admin overview (FR-39): people, organisations, releases, and each publisher's releases. */
export default async function AdminOverviewPage() {
  await requireAdmin("/admin/overview");
  const o = await serverGet<AdminOverview>("/admin/overview");
  const waiting = o.releases.oldestPendingAt ? ageOf(o.releases.oldestPendingAt) : null;

  return (
    <div className="page-container py-10 sm:py-14">
      <div className="space-y-10">
        <AdminHeader
          title="Overview"
          intro="Who is using the site, what is live, and what needs your attention."
          section="overview"
        />

        <section aria-labelledby="totals-heading" className="space-y-4">
          <h2 id="totals-heading" className="sr-only">
            Totals
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              label="Readers"
              value={o.users.readers}
              icon={<PeopleIcon />}
              lines={[
                `${nz(o.users.newReaders30d)} new in the last 30 days`,
                `${nz(o.users.readersUnverified)} not confirmed their email`,
              ]}
            />
            <Stat
              label="Publishers"
              value={o.users.publishers}
              icon={<BuildingIcon />}
              lines={[
                `${nz(o.users.newPublishers30d)} new in the last 30 days`,
                `${nz(o.organisations.VERIFIED)} verified, ${nz(o.organisations.PENDING)} waiting`,
              ]}
              href="/admin/organisations?status=all"
              linkLabel="All organisations"
            />
            <Stat
              label="Live releases"
              value={o.releases.PUBLISHED}
              icon={<DocumentIcon />}
              lines={[
                `${nz(o.releases.published30d)} published in the last 30 days`,
                `${nz(o.releases.featured)} featured on the homepage`,
              ]}
              href="/admin?status=PUBLISHED"
              linkLabel="Published releases"
            />
            <Stat
              label="Waiting for review"
              value={o.releases.PENDING}
              icon={<ClockIcon />}
              tone={waiting && waiting.days >= 2 ? "warning" : "default"}
              lines={[
                waiting
                  ? waiting.days === 0
                    ? "The oldest arrived today"
                    : `The oldest has waited ${waiting.label}`
                  : "Nothing to review",
                `${nz(o.organisations.PENDING)} ${o.organisations.PENDING === 1 ? "organisation" : "organisations"} to verify`,
              ]}
              href="/admin"
              linkLabel="Open the review queue"
            />
          </ul>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section
            aria-labelledby="releases-heading"
            className="space-y-4 rounded-card border border-line bg-white p-5 shadow-card sm:p-6"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="releases-heading" className="text-xl">
                Releases by status
              </h2>
              <p className="text-sm text-muted">{plural(o.releases.total, "release")} in all</p>
            </div>
            <ul className="space-y-3">
              {releaseRows.map((r) => (
                <ShareRow
                  key={r.status}
                  label={r.label}
                  count={o.releases[r.status]}
                  total={o.releases.total}
                  bar={r.bar}
                  href={r.href}
                />
              ))}
            </ul>
          </section>

          <section
            aria-labelledby="orgs-heading"
            className="space-y-4 rounded-card border border-line bg-white p-5 shadow-card sm:p-6"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="orgs-heading" className="text-xl">
                Organisations
              </h2>
              <p className="text-sm text-muted">
                {plural(o.organisations.total, "organisation")} in all
              </p>
            </div>
            <ul className="space-y-3">
              <ShareRow
                label="Verified"
                count={o.organisations.VERIFIED}
                total={o.organisations.total}
                bar="bg-success"
                href="/admin/organisations?status=VERIFIED"
              />
              <ShareRow
                label="Waiting for verification"
                count={o.organisations.PENDING}
                total={o.organisations.total}
                bar="bg-warning"
                href="/admin/organisations?status=PENDING"
              />
              <ShareRow
                label="Suspended"
                count={o.organisations.SUSPENDED}
                total={o.organisations.total}
                bar="bg-danger"
                href="/admin/organisations?status=SUSPENDED"
              />
            </ul>
          </section>
        </div>

        <section aria-labelledby="publishers-heading" className="space-y-4">
          <div className="space-y-1">
            <h2 id="publishers-heading" className="text-2xl">
              Publishers and their releases
            </h2>
            <p className="text-muted">
              Most live releases first.
              {o.publishersShown < o.organisations.total &&
                ` Showing the top ${nz(o.publishersShown)} of ${nz(o.organisations.total)}.`}
            </p>
          </div>
          {o.publishers.length === 0 ? (
            <EmptyState art="documents" title="No publishers yet">
              <p>Organisations appear here once a publisher registers.</p>
            </EmptyState>
          ) : (
            <>
              <ul className="space-y-3 md:hidden">
                {o.publishers.map((p) => (
                  <li
                    key={p.id}
                    className="space-y-3 rounded-card border border-line bg-white p-4 shadow-card"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words font-semibold text-navy">{p.name}</p>
                        <p className="text-sm text-muted">{byline(p)}</p>
                      </div>
                      <OrgStatus status={p.status} />
                    </div>
                    <dl className="grid grid-cols-4 gap-2 rounded-card bg-surface p-3 text-center">
                      <Figure label="Live" value={p.live} strong />
                      <Figure label="Waiting" value={p.pending} />
                      <Figure label="Drafts" value={p.drafts} />
                      <Figure label="All" value={p.total} />
                    </dl>
                    <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                      Last published {p.lastPublishedAt ? formatDate(p.lastPublishedAt) : "not yet"}
                      {p.isDemo && <Tag>Demo</Tag>}
                    </p>
                  </li>
                ))}
              </ul>
              <div
                className="table-scroll hidden overflow-x-auto rounded-card border border-line bg-white shadow-card md:block"
                role="region"
                aria-labelledby="publishers-heading"
                tabIndex={0}
              >
                <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
                  <thead className="bg-surface text-xs uppercase tracking-label text-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Publisher
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-semibold">
                        Live
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-semibold">
                        Waiting
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-semibold">
                        Drafts
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-semibold">
                        All
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Last published
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {o.publishers.map((p) => (
                      <tr key={p.id} className="transition-colors hover:bg-navy-wash">
                        <th scope="row" className="px-4 py-3 font-normal">
                          <span className="block font-semibold text-navy">{p.name}</span>
                          <span className="flex flex-wrap items-center gap-2 text-muted">
                            {byline(p)}
                            {p.isDemo && <Tag>Demo</Tag>}
                          </span>
                        </th>
                        <td className="px-4 py-3">
                          <OrgStatus status={p.status} />
                        </td>
                        <td className="px-4 py-3 text-right font-serif text-lg font-bold text-navy tabular-nums">
                          {nz(p.live)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right tabular-nums ${p.pending > 0 ? "font-semibold text-warning" : "text-charcoal"}`}
                        >
                          {nz(p.pending)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-charcoal">
                          {nz(p.drafts)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-charcoal">
                          {nz(p.total)}
                        </td>
                        <td className="px-4 py-3 text-charcoal">
                          {p.lastPublishedAt ? formatDate(p.lastPublishedAt) : "Not yet"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

type PublisherRow = AdminOverview["publishers"][number];

/** "Owner name · joined 3 May 2026"; the owner is left out when it repeats the organisation. */
function byline(p: PublisherRow) {
  const joined = `joined ${formatDate(p.joinedAt)}`;
  return p.ownerName.trim() === p.name.trim() ? joined : `${p.ownerName} · ${joined}`;
}

function OrgStatus({ status }: { status: OrganisationStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-label ${orgStatus[status].className}`}
    >
      {orgStatus[status].label}
    </span>
  );
}

function Figure({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex flex-col-reverse gap-0.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd
        className={`tabular-nums ${strong ? "font-serif text-xl font-bold text-navy" : "text-lg text-charcoal"}`}
      >
        {nz(value)}
      </dd>
    </div>
  );
}

function Stat({
  label,
  value,
  icon,
  lines,
  href,
  linkLabel,
  tone = "default",
}: {
  label: string;
  value: number;
  icon: ReactNode;
  lines: string[];
  href?: string;
  linkLabel?: string;
  tone?: "default" | "warning";
}) {
  return (
    <li className="flex flex-col gap-3 rounded-card border border-line bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-charcoal">{label}</p>
        <span
          aria-hidden="true"
          className={`inline-flex size-10 items-center justify-center rounded-full ${
            tone === "warning" ? "bg-warning text-white" : "bg-brand-tint text-brand"
          }`}
        >
          {icon}
        </span>
      </div>
      <p className="font-serif text-4xl font-bold leading-none text-navy tabular-nums">
        {nz(value)}
      </p>
      <ul className="space-y-1 text-sm text-muted">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      {href && linkLabel && (
        <Link
          href={href}
          className="mt-auto inline-flex min-h-11 items-center text-sm font-semibold"
        >
          {linkLabel}
        </Link>
      )}
    </li>
  );
}

function ShareRow({
  label,
  count,
  total,
  bar,
  href,
}: {
  label: string;
  count: number;
  total: number;
  bar: string;
  href: string;
}) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  const text = (
    <span className="flex items-baseline justify-between gap-3">
      <span>{label}</span>
      <span className="tabular-nums text-charcoal">
        <span className="font-semibold text-navy">{nz(count)}</span>
        <span className="text-muted"> · {pct}%</span>
      </span>
    </span>
  );
  return (
    <li className="space-y-1.5">
      {href ? (
        <Link
          href={href}
          className="block min-h-11 py-1 text-sm text-charcoal no-underline hover:text-brand"
        >
          {text}
          <Meter pct={pct} bar={bar} />
        </Link>
      ) : (
        <div className="py-1 text-sm">
          {text}
          <Meter pct={pct} bar={bar} />
        </div>
      )}
    </li>
  );
}

function Meter({ pct, bar }: { pct: number; bar: string }) {
  return (
    <span aria-hidden="true" className="mt-1.5 block h-2 overflow-hidden rounded-full bg-surface">
      <span className={`block h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
    </span>
  );
}

const iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
};

function PeopleIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.5a6.5 6.5 0 0 1 3.5 5.5" />
    </svg>
  );
}

function BuildingIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4" y="3" width="16" height="18" rx="1.5" />
      <path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3" />
    </svg>
  );
}

function DocumentIcon() {
  return (
    <svg {...iconProps}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}
