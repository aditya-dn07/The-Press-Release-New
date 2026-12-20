import type { ReactNode } from "react";

/** Small uppercase, letter-spaced label above headings, and for tags. */
export function Eyebrow({
  children,
  tone = "brand",
}: {
  children: ReactNode;
  tone?: "brand" | "muted";
}) {
  return (
    <p
      className={`text-xs font-semibold uppercase tracking-label ${
        tone === "brand" ? "text-brand" : "text-muted"
      }`}
    >
      {children}
    </p>
  );
}
