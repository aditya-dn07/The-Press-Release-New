"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass } from "@/components/Button";
import { useSession } from "@/components/SessionProvider";
import { loginToSaveHref, useShortlist } from "@/components/ShortlistProvider";
import { ApiError } from "@/lib/api";

function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-4"
      fill={filled ? "currentColor" : "none"}
    >
      <path
        d="M6 3h12v18l-6-4-6 4V3z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Save to shortlist (FR-20). Logged-out visitors are sent to log in and come back to the same
 * page, where the release is saved (FR-21).
 */
export function SaveButton({ releaseId, title }: { releaseId: string; title: string }) {
  const { user, loading } = useSession();
  const { saved, save, remove } = useShortlist();
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSaved = Boolean(saved?.has(releaseId));

  if (!loading && !user) {
    return (
      <Link
        href={loginToSaveHref(pathname, releaseId)}
        className={buttonClass("secondary")}
        onClick={(e) => {
          // Keep this page's search and filters too, so the visitor comes back to the same list.
          e.preventDefault();
          router.push(
            loginToSaveHref(window.location.pathname + window.location.search, releaseId),
          );
        }}
      >
        <BookmarkIcon filled={false} />
        Save<span className="sr-only"> “{title}” to your shortlist (log in first)</span>
      </Link>
    );
  }

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      if (isSaved) await remove(releaseId);
      else await save(releaseId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        className={buttonClass("secondary")}
        aria-pressed={isSaved}
        disabled={loading || busy || (user !== null && saved === null)}
        onClick={() => void toggle()}
      >
        <BookmarkIcon filled={isSaved} />
        {isSaved ? "Saved" : "Save"}
        <span className="sr-only"> “{title}” to your shortlist</span>
      </button>
      {error && (
        <span role="alert" className="text-sm font-medium text-danger">
          {error}
        </span>
      )}
    </span>
  );
}
