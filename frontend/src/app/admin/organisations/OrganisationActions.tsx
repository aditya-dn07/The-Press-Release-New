"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { ApiError, apiSend } from "@/lib/api";
import type { OrganisationStatus } from "@/lib/types";

type Action = "verify" | "suspend" | "reactivate";

const actionsFor: Record<OrganisationStatus, Action[]> = {
  PENDING: ["verify", "suspend"],
  VERIFIED: ["suspend"],
  SUSPENDED: ["reactivate"],
};

const labels: Record<Action, { idle: string; busy: string }> = {
  verify: { idle: "Verify", busy: "Verifying…" },
  suspend: { idle: "Suspend", busy: "Suspending…" },
  reactivate: { idle: "Reactivate", busy: "Reactivating…" },
};

/** Verify, Suspend and Reactivate for one organisation (FR-45). Suspend asks to confirm. */
export function OrganisationActions({
  id,
  name,
  status,
}: {
  id: string;
  name: string;
  status: OrganisationStatus;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<Action | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  async function run(action: Action) {
    setBusy(action);
    setMessage(null);
    try {
      await apiSend("POST", `/admin/organisations/${id}/${action}`);
      setConfirming(false);
      // The organisation usually leaves the current list, so the page shows the confirmation.
      const params = new URLSearchParams(window.location.search);
      params.set("done", action);
      params.set("org", name);
      router.replace(`${window.location.pathname}?${params}`, { scroll: false });
      router.refresh();
    } catch (err) {
      setMessage({
        tone: "error",
        text: err instanceof ApiError ? err.message : "Something went wrong. Please try again.",
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      {confirming ? (
        <div role="group" aria-label={`Confirm suspending ${name}`} className="space-y-2">
          <p className="text-sm font-semibold">
            Suspend {name}? Its releases are hidden and it cannot submit.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" disabled={busy !== null} onClick={() => void run("suspend")}>
              {busy === "suspend" ? labels.suspend.busy : "Yes, suspend"}
            </Button>
            <Button variant="secondary" autoFocus onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actionsFor[status].map((action) => (
            <Button
              key={action}
              variant="secondary"
              disabled={busy !== null}
              aria-busy={busy === action}
              onClick={() => (action === "suspend" ? setConfirming(true) : void run(action))}
            >
              {busy === action ? labels[action].busy : labels[action].idle}
              <span className="sr-only"> {name}</span>
            </Button>
          ))}
        </div>
      )}
      <div aria-live="polite">
        {message && (
          <p
            role={message.tone === "error" ? "alert" : undefined}
            className={`text-sm font-medium ${message.tone === "error" ? "text-danger" : "text-success"}`}
          >
            {message.tone === "error" ? "Problem: " : "Done: "}
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
}
