// Release status badge. Colour is never the only signal: the status word is always shown.

export type ReleaseStatus = "DRAFT" | "PENDING" | "PUBLISHED" | "REJECTED" | "WITHDRAWN";

const styles: Record<ReleaseStatus, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-surface text-charcoal border-line" },
  PENDING: { label: "Pending review", className: "bg-warning text-white border-warning" },
  PUBLISHED: { label: "Published", className: "bg-success text-white border-success" },
  REJECTED: { label: "Rejected", className: "bg-danger text-white border-danger" },
  WITHDRAWN: { label: "Withdrawn", className: "bg-white text-muted border-muted" },
};

export function Badge({ status }: { status: ReleaseStatus }) {
  const { label, className } = styles[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-label ${className}`}
    >
      {label}
    </span>
  );
}

/** A small label that is not a release status, e.g. "Featured" or "Demo". */
export function Tag({ children, tone = "muted" }: { children: string; tone?: "brand" | "muted" }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-label ${
        tone === "brand"
          ? "border-brand bg-brand-tint text-navy"
          : "border-line bg-white text-muted"
      }`}
    >
      {children}
    </span>
  );
}
