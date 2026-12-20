"use client";

import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/Button";
import { Notice } from "@/components/Notice";
import { useSession } from "@/components/SessionProvider";
import { ApiError, apiSend } from "@/lib/api";

type State = { status: "checking" } | { status: "done" } | { status: "error"; message: string };

/** Confirms the token from the email link as soon as the page opens. */
export function VerifyEmail({ token }: { token: string }) {
  const { user, refresh } = useSession();
  const started = useRef(false);
  const [state, setState] = useState<State>(
    token
      ? { status: "checking" }
      : {
          status: "error",
          message: "This link is incomplete. Open the link from your email again.",
        },
  );

  useEffect(() => {
    // Run once, even when React mounts the component twice in development.
    if (!token || started.current) return;
    started.current = true;
    apiSend("POST", "/auth/verify-email", { token })
      .then(async () => {
        setState({ status: "done" });
        await refresh();
      })
      .catch((err) =>
        setState({
          status: "error",
          message:
            err instanceof ApiError ? err.message : "Something went wrong. Please try again.",
        }),
      );
  }, [token, refresh]);

  if (state.status === "checking") {
    return <Notice title="Confirming your email address…" />;
  }
  if (state.status === "done") {
    return (
      <div className="space-y-5">
        <Notice tone="success" title="Thank you, your email address is confirmed." />
        <ButtonLink href={user?.role === "PUBLISHER" ? "/dashboard" : "/"}>Continue</ButtonLink>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <Notice tone="error" title="We could not confirm your email address">
        {state.message}
      </Notice>
      {user && !user.emailVerified ? (
        <p className="text-sm">Use “Send a new link” in the banner at the top of the page.</p>
      ) : (
        <ButtonLink href="/login?next=/account" variant="secondary">
          Log in
        </ButtonLink>
      )}
    </div>
  );
}
