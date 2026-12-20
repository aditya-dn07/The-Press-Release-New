import Link from "next/link";

export type Pill = { href: string; label: string; count?: number; active: boolean };

/** Status filters as a row of links (dashboard and admin lists). The active one is marked. */
export function FilterPills({ label, pills }: { label: string; pills: Pill[] }) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-2">
        {pills.map((p) => (
          <li key={p.href}>
            <Link
              href={p.href}
              aria-current={p.active ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold no-underline ${
                p.active
                  ? "border-navy bg-navy text-white hover:text-white"
                  : "border-line bg-white text-navy hover:border-brand hover:text-navy"
              }`}
            >
              {p.label}
              {p.count !== undefined && (
                <span className={p.active ? "text-white" : "text-muted"}>{p.count}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
