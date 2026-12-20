"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ButtonLink } from "@/components/Button";
import { useSession } from "@/components/SessionProvider";
import { apiSend } from "@/lib/api";
import { publishHref } from "@/lib/config";

const linkClass =
  "inline-flex min-h-11 min-w-11 items-center justify-center text-sm font-semibold text-navy no-underline hover:text-brand";

/** Right-hand side of the header: Log in + Publish, or the account links + Log out. */
export function SessionActions() {
  const { user, loading, refresh } = useSession();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  // Same footprint while loading, so the header does not jump.
  if (loading) return <div aria-hidden="true" className="h-11 w-44" />;

  if (!user) {
    return (
      <div className="flex items-center gap-5">
        <Link href="/login" className={linkClass}>
          Log in
        </Link>
        <ButtonLink href={publishHref}>Publish</ButtonLink>
      </div>
    );
  }

  async function logOut() {
    setLoggingOut(true);
    try {
      await apiSend("POST", "/auth/logout");
    } finally {
      await refresh();
      setLoggingOut(false);
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="flex items-center gap-5">
      <Link href="/account" className={linkClass}>
        <span className="sr-only">Your account: </span>
        <span className="max-w-32 truncate" title={user.name}>
          {user.name}
        </span>
      </Link>
      <button
        type="button"
        onClick={logOut}
        disabled={loggingOut}
        className={`${linkClass} disabled:opacity-50`}
      >
        {loggingOut ? "Logging out…" : "Log out"}
      </button>
      {user.role === "PUBLISHER" && <ButtonLink href="/dashboard">Dashboard</ButtonLink>}
      {user.role === "ADMIN" && <ButtonLink href="/admin">Admin</ButtonLink>}
      {user.role === "READER" && <ButtonLink href="/shortlist">Shortlist</ButtonLink>}
    </div>
  );
}
