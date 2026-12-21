"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, buttonClass } from "@/components/Button";
import { ApiError, apiSend } from "@/lib/api";
import type { Release, ReleaseStatus } from "@/lib/types";
import { editReleaseHref } from "@/lib/urls";

/** Edit or view, duplicate as draft, and delete (drafts only, with a confirmation step). */
export function ReleaseRowActions({
  id,
  releaseRef,
  title,
  status,
  showOpen = true,
}: {
  id: string;
  /** "{title-slug}-{code}" for the edit page address. */
  releaseRef: string;
  title: string;
  status: ReleaseStatus;
  showOpen?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"duplicate" | "delete" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editable = status === "DRAFT" || status === "REJECTED";

  async function run(kind: "duplicate" | "delete") {
    setBusy(kind);
    setError(null);
    try {
      if (kind === "duplicate") {
        const { release } = await apiSend<{ release: Release }>(
          "POST",
          `/releases/${id}/duplicate`,
        );
        router.push(`${editReleaseHref(release.ref)}?duplicated=1`);
      } else {
        await apiSend("DELETE", `/releases/${id}`);
        router.push("/dashboard?deleted=1");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setBusy(null);
    }
  }

  if (confirming) {
    return (
      <div role="group" aria-label="Confirm delete" className="flex flex-wrap items-center gap-3">
        <p className="text-sm font-semibold">Delete “{title}”? This cannot be undone.</p>
        <Button variant="danger" disabled={busy !== null} onClick={() => void run("delete")}>
          {busy === "delete" ? "Deleting…" : "Yes, delete draft"}
        </Button>
        <Button
          variant="secondary"
          autoFocus
          disabled={busy !== null}
          onClick={() => setConfirming(false)}
        >
          Cancel
        </Button>
        {error && (
          <p role="alert" className="w-full text-sm font-medium text-danger">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {showOpen && (
        <Link href={editReleaseHref(releaseRef)} className={buttonClass("secondary")}>
          {editable ? "Edit" : "View"}
          <span className="sr-only"> {title}</span>
        </Link>
      )}
      {status !== "PENDING" && (
        <Button variant="secondary" disabled={busy !== null} onClick={() => void run("duplicate")}>
          {busy === "duplicate" ? "Duplicating…" : "Duplicate as draft"}
          <span className="sr-only"> {title}</span>
        </Button>
      )}
      {status === "DRAFT" && (
        <Button variant="secondary" disabled={busy !== null} onClick={() => setConfirming(true)}>
          Delete<span className="sr-only"> {title}</span>
        </Button>
      )}
      {error && (
        <p role="alert" className="w-full text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
