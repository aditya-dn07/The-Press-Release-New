"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { useShortlist } from "@/components/ShortlistProvider";
import { ApiError } from "@/lib/api";

/** Remove from the shortlist (FR-22, FR-23). The page then reloads its list. */
export function RemoveButton({ releaseId, title }: { releaseId: string; title: string }) {
  const { remove } = useShortlist();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button
        variant="secondary"
        disabled={busy}
        aria-busy={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await remove(releaseId);
            router.refresh();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Could not remove it. Try again.");
            setBusy(false);
          }
        }}
      >
        {busy ? "Removing…" : "Remove"}
        <span className="sr-only"> “{title}” from your shortlist</span>
      </Button>
      {error && (
        <span role="alert" className="text-sm font-medium text-danger">
          {error}
        </span>
      )}
    </span>
  );
}
