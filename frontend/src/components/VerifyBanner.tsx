"use client";

import { useState } from "react";
import { useSession } from "@/components/SessionProvider";
import { ApiError, apiSend } from "@/lib/api";

/** Reminds logged-in users to confirm their email address, with a resend button (FR-03). */
export function VerifyBanner() {
  const { user } = useSession();
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  if (!user || user.emailVerified) return null;

  async function resend() {
    setState("sending");
    try {
      const res = await apiSend<{ message: string }>("POST", "/auth/resend-verification");
      setMessage(res.message);
      setState("sent");
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setState("error");
    }
  }

  return (
    <div className="border-b border-line bg-brand-tint">
      <div className="page-container flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm text-navy">
        <p role="status">
          {state === "sent" || state === "error" ? (
            message
          ) : (
            <>
              Please confirm your email address. We sent a link to <strong>{user.email}</strong>.
            </>
          )}
        </p>
        {state !== "sent" && (
          <button
            type="button"
            onClick={resend}
            disabled={state === "sending"}
            className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4 hover:text-brand-dark disabled:opacity-50"
          >
            {state === "sending" ? "Sending…" : "Send a new link"}
          </button>
        )}
      </div>
    </div>
  );
}
