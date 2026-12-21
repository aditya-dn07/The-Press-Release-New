import type { ReactNode } from "react";

type Art = "search" | "inbox" | "bookmark" | "documents";

/**
 * A friendly empty state (PRD 4.8): a small inline illustration in the brand tints, a heading,
 * one or two sentences, and usually one action. The illustration is decorative.
 */
export function EmptyState({
  art = "documents",
  title,
  children,
  action,
  headingLevel = 2,
}: {
  art?: Art;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="flex flex-col items-center gap-4 rounded-card border border-dashed border-brand-soft bg-white px-6 py-10 text-center sm:py-14">
      <Illustration art={art} />
      <Heading className="text-xl sm:text-2xl">{title}</Heading>
      {children && <div className="max-w-md space-y-2 text-charcoal">{children}</div>}
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

function Illustration({ art }: { art: Art }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 120 96"
      className="h-20 w-auto sm:h-24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="60" cy="88" rx="42" ry="5" fill="var(--color-brand-tint)" />
      {art === "search" && (
        <>
          <rect
            x="18"
            y="14"
            width="60"
            height="70"
            rx="6"
            fill="#fff"
            stroke="var(--color-line)"
            strokeWidth="2"
          />
          <path d="M30 32h36M30 44h28M30 56h32" stroke="var(--color-brand-soft)" strokeWidth="4" />
          <circle
            cx="78"
            cy="54"
            r="16"
            fill="var(--color-brand-tint)"
            stroke="var(--color-navy)"
            strokeWidth="4"
          />
          <path d="M90 66l12 12" stroke="var(--color-navy)" strokeWidth="6" />
        </>
      )}
      {art === "inbox" && (
        <>
          <path
            d="M22 50l12-30h52l12 30v26a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6V50z"
            fill="#fff"
            stroke="var(--color-navy)"
            strokeWidth="3"
          />
          <path d="M22 50h22l6 10h20l6-10h22" stroke="var(--color-navy)" strokeWidth="3" />
          <path d="M48 32h24M52 40h16" stroke="var(--color-brand)" strokeWidth="4" />
        </>
      )}
      {art === "bookmark" && (
        <>
          <rect
            x="24"
            y="12"
            width="56"
            height="72"
            rx="6"
            fill="#fff"
            stroke="var(--color-line)"
            strokeWidth="2"
          />
          <path d="M34 30h36M34 42h28M34 54h32" stroke="var(--color-brand-soft)" strokeWidth="4" />
          <path d="M72 8h22v42l-11-8-11 8z" fill="var(--color-brand)" />
        </>
      )}
      {art === "documents" && (
        <>
          <rect
            x="36"
            y="8"
            width="54"
            height="66"
            rx="6"
            fill="var(--color-brand-tint)"
            stroke="var(--color-brand-soft)"
            strokeWidth="2"
          />
          <rect
            x="26"
            y="18"
            width="54"
            height="66"
            rx="6"
            fill="#fff"
            stroke="var(--color-navy)"
            strokeWidth="3"
          />
          <path d="M36 32h12" stroke="var(--color-brand)" strokeWidth="5" />
          <path d="M36 46h34M36 56h28M36 66h30" stroke="var(--color-line)" strokeWidth="4" />
        </>
      )}
    </svg>
  );
}
