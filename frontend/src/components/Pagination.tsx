import Link from "next/link";
import { buttonClass } from "@/components/Button";

/** Previous / Next with "Page 2 of 5" (FR-11). `hrefFor` keeps the other filters in the URL. */
export function Pagination({
  page,
  totalPages,
  hrefFor,
}: {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} rel="prev" className={buttonClass("secondary")}>
          Previous page
        </Link>
      ) : (
        <span />
      )}
      <p className="text-sm text-muted">
        Page {page} of {totalPages}
      </p>
      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} rel="next" className={buttonClass("secondary")}>
          Next page
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
