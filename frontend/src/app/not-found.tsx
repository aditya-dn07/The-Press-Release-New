import { AccentBar } from "@/components/AccentBar";
import { ButtonLink } from "@/components/Button";

// FR-14: friendly 404.
export default function NotFound() {
  return (
    <div className="page-container py-16 sm:py-24">
      <div className="max-w-2xl space-y-5">
        <AccentBar />
        <h1 className="text-3xl sm:text-4xl">We could not find that page</h1>
        <p className="text-lg text-charcoal">
          The page may have moved, or the release may no longer be available.
        </p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/releases">Browse releases</ButtonLink>
          <ButtonLink href="/" variant="secondary">
            Go to the homepage
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
