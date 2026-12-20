import type { ComponentProps } from "react";

/** White card with a 1px border and 8px radius. `className` is for layout only. */
export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return <div className={`rounded-card border border-line bg-white p-5 ${className}`} {...props} />;
}
