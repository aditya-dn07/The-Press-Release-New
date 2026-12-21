import Link from "next/link";
import type { ReactNode } from "react";
import { CheckIcon, LockIcon } from "@/components/icons";
import type { Portal } from "@/lib/portals";

// Layout for the login and register pages of each portal (PRD 4.1). Every portal has its own
// badge, panel colour and card stripe, so a visitor can tell at once which one they are in.

const tones: Record<
  Portal,
  { badge: string; panel: string; heading: string; text: string; icon: string; stripe: string }
> = {
  reader: {
    badge: "bg-white text-brand",
    panel: "bg-brand-tint",
    heading: "text-navy",
    text: "text-charcoal",
    icon: "text-brand",
    stripe: "bg-brand",
  },
  publisher: {
    badge: "bg-white text-navy",
    panel: "on-navy bg-navy",
    heading: "text-white",
    text: "text-white",
    icon: "text-white",
    stripe: "bg-navy",
  },
  admin: {
    badge: "bg-charcoal text-white",
    panel: "border border-line bg-surface",
    heading: "text-navy",
    text: "text-charcoal",
    icon: "text-charcoal",
    stripe: "bg-charcoal",
  },
};

const badgeLabel: Record<Portal, string> = {
  reader: "Reader portal",
  publisher: "Publisher portal",
  admin: "Admin portal",
};

export function PortalShell({
  portal,
  title,
  intro,
  benefits,
  benefitsTitle,
  children,
  links,
}: {
  portal: Portal;
  title: string;
  intro: ReactNode;
  benefits: string[];
  benefitsTitle: string;
  children: ReactNode;
  /** Cross links under the form, e.g. "Publishing a release? Publisher login". */
  links?: ReactNode;
}) {
  const tone = tones[portal];
  return (
    <div className="page-container py-8 sm:py-14">
      <div className="mx-auto grid max-w-5xl gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-0">
        <div
          className={`rounded-card p-6 sm:p-8 lg:col-start-1 lg:row-start-1 lg:rounded-b-none lg:pb-4 ${tone.panel}`}
        >
          <p
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-label ${tone.badge}`}
          >
            {portal === "admin" && <LockIcon className="size-3.5 shrink-0" />}
            {badgeLabel[portal]}
          </p>
          <h1 className={`mt-4 text-3xl sm:text-4xl ${tone.heading}`}>{title}</h1>
          <div className={`mt-3 ${tone.text}`}>{intro}</div>
        </div>

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="overflow-hidden rounded-card border border-line bg-white">
            <div aria-hidden="true" className={`h-1.5 ${tone.stripe}`} />
            <div className="p-6 sm:p-8">{children}</div>
          </div>
          {links && <div className="mt-5 space-y-1 text-sm text-charcoal">{links}</div>}
        </div>

        <div
          className={`rounded-card p-6 sm:p-8 lg:col-start-1 lg:row-start-2 lg:rounded-t-none lg:pt-4 ${tone.panel}`}
        >
          <h2
            className={`font-sans text-sm font-semibold uppercase tracking-label ${tone.heading}`}
          >
            {benefitsTitle}
          </h2>
          <ul className={`mt-4 space-y-3 ${tone.text}`}>
            {benefits.map((b) => (
              <li key={b} className="flex gap-3">
                <CheckIcon className={`mt-0.5 size-5 shrink-0 ${tone.icon}`} />
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** One cross link line: "Publishing a release? <a>Publisher login</a>" (44 px tall link). */
export function PortalLink({
  question,
  href,
  label,
}: {
  question: string;
  href: string;
  label: string;
}) {
  return (
    <p className="flex flex-wrap items-center gap-x-1.5">
      <span>{question}</span>
      <Link href={href} className="inline-flex min-h-11 items-center font-semibold">
        {label}
      </Link>
    </p>
  );
}
