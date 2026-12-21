import Link from "next/link";
import { footerNav, siteConfig } from "@/lib/config";

export function Footer() {
  return (
    <footer className="on-navy bg-navy-gradient text-white">
      <div className="page-container grid gap-10 py-12 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="space-y-3">
          <p className="font-serif text-2xl font-bold">{siteConfig.name}</p>
          <div className="flex items-center gap-4">
            <span aria-hidden="true" className="block h-1 w-12 bg-white" />
            <p className="text-xs font-semibold uppercase tracking-label text-line">
              {siteConfig.tagline}
            </p>
          </div>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {footerNav.map((group) => (
            <div key={group.heading} className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-label text-line">
                {group.heading}
              </p>
              <ul className="text-sm">
                {group.links.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-11 min-w-11 items-center text-white no-underline underline-offset-4 hover:text-white hover:underline"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t border-navy-dark">
        <p className="page-container py-4 text-sm text-line">
          © {new Date().getFullYear()} {siteConfig.name}
        </p>
      </div>
    </footer>
  );
}
