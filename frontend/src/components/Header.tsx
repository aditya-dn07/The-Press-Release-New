import Image from "next/image";
import Link from "next/link";
import { NavLinks } from "@/components/NavLinks";
import { SessionActions } from "@/components/SessionActions";
import { mainNav, siteConfig } from "@/lib/config";

export function Header() {
  return (
    <header className="border-b border-line bg-white">
      <div className="page-container flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3">
        <Link href="/" className="shrink-0" aria-label={`${siteConfig.name} home`}>
          <Image
            src="/assets/logo-tpr.png"
            alt={siteConfig.name}
            width={2172}
            height={724}
            preload
            className="h-11 w-auto sm:h-12"
            sizes="150px"
          />
        </Link>

        <nav aria-label="Main" className="order-last w-full md:order-none md:ml-auto md:w-auto">
          <NavLinks items={mainNav} />
        </nav>

        {/* After the nav in the DOM so keyboard order matches the desktop layout. */}
        <SessionActions />
      </div>
    </header>
  );
}
