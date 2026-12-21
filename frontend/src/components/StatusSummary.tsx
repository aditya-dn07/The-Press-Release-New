import Link from "next/link";

export type StatusCard = {
  href: string;
  label: string;
  count: number;
  active: boolean;
  tone: "all" | "draft" | "pending" | "published" | "rejected" | "withdrawn";
};

// The stripe matches the status badge colours (PRD 4.8 rule 4); the word is always shown.
const stripe: Record<StatusCard["tone"], string> = {
  all: "bg-navy",
  draft: "bg-muted",
  pending: "bg-warning",
  published: "bg-success",
  rejected: "bg-danger",
  withdrawn: "bg-line",
};

/**
 * Summary cards per status that also filter the list (dashboard and admin queue). A nav of
 * links; the active card is marked with aria-current and a navy outline.
 */
export function StatusSummary({ label, cards }: { label: string; cards: StatusCard[] }) {
  return (
    <nav aria-label={label}>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((c) => (
          <li key={c.href}>
            <Link
              href={c.href}
              aria-current={c.active ? "page" : undefined}
              className={`lift group relative flex h-full min-h-20 flex-col justify-between overflow-hidden rounded-card border bg-white px-4 pb-3 pt-4 no-underline hover:border-brand ${
                c.active ? "border-navy ring-1 ring-navy" : "border-line"
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 top-0 h-1 ${stripe[c.tone]}`}
              />
              <span className="font-serif text-3xl font-bold leading-none text-navy">
                {c.count.toLocaleString("en-NZ")}
              </span>
              <span
                className={`mt-2 text-sm font-semibold ${c.active ? "text-navy" : "text-charcoal group-hover:text-brand"}`}
              >
                {c.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
