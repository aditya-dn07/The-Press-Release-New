"use client";

import { useState } from "react";
import { Button } from "@/components/Button";

/** Share (copy link) and Print on the release page (FR-12). */
export function ShareActions() {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href.split("#")[0]);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
    window.setTimeout(() => setCopied(null), 4000);
  }

  return (
    <>
      <Button variant="secondary" onClick={() => void copy()}>
        {copied === "yes" ? "Link copied" : "Copy link"}
      </Button>
      <Button variant="secondary" onClick={() => window.print()}>
        Print
      </Button>
      <span role="status" className="sr-only">
        {copied === "yes" ? "Link copied to the clipboard" : ""}
        {copied === "failed" ? "Could not copy the link. Copy it from the address bar." : ""}
      </span>
    </>
  );
}
