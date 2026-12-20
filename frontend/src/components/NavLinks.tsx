"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = { readonly href: string; readonly label: string };

/** Header navigation. Marks the current section with aria-current and an underline. */
export function NavLinks({ items }: { items: readonly NavItem[] }) {
  const pathname = usePathname();

  return (
    <ul className="flex flex-wrap gap-x-6 text-sm font-semibold">
      {items.map((item) => {
        const current = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={current ? "page" : undefined}
              className={`inline-flex min-h-11 items-center border-b-2 no-underline hover:text-brand ${
                current ? "border-brand text-brand" : "border-transparent text-navy"
              }`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
