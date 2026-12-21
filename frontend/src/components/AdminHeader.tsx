import Link from "next/link";
import { AccentBar } from "@/components/AccentBar";

const sections = [
  { key: "overview", href: "/admin/overview", label: "Overview" },
  { key: "releases", href: "/admin", label: "Review queue" },
  { key: "organisations", href: "/admin/organisations", label: "Organisations" },
] as const;

/** Title and section tabs shared by the admin pages. */
export function AdminHeader({
  title,
  intro,
  section,
}: {
  title: string;
  intro?: string;
  section: (typeof sections)[number]["key"];
}) {
  return (
    <div className="space-y-6">
      <nav aria-label="Admin sections" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex min-w-max gap-1 border-b border-line">
          {sections.map((s) => {
            const active = s.key === section;
            return (
              <li key={s.key}>
                <Link
                  href={s.href}
                  aria-current={active ? "page" : undefined}
                  className={`-mb-px inline-flex min-h-11 items-center border-b-[3px] px-4 text-sm font-semibold no-underline transition-colors ${
                    active
                      ? "border-brand text-navy"
                      : "border-transparent text-muted hover:border-brand-soft hover:text-navy"
                  }`}
                >
                  {s.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="space-y-3">
        <AccentBar />
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        {intro && <p className="max-w-3xl text-muted">{intro}</p>}
      </div>
    </div>
  );
}
