"use client";

import { useEffect } from "react";
import { AccentBar } from "@/components/AccentBar";
import { Button, ButtonLink } from "@/components/Button";

// Shown when a page fails to load. Usually the hosted backend is still waking up (FR-14).
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="page-container py-16 sm:py-24">
      <div className="max-w-2xl space-y-5">
        <AccentBar />
        <h1 className="text-3xl sm:text-4xl">This page did not load</h1>
        <p className="text-lg text-charcoal">
          Our server may be waking up after a quiet spell, which can take up to a minute. Please try
          again.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={reset}>Try again</Button>
          <ButtonLink href="/" variant="secondary">
            Go to the homepage
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
