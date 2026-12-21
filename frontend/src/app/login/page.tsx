import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";
import { PortalLink, PortalShell } from "@/components/PortalShell";
import { portals, withNext } from "@/lib/portals";
import { safeNext } from "@/lib/redirect";

export const metadata: Metadata = { title: "Reader login", robots: { index: false } };

/** Why the visitor was sent here, when a protected page or a Save button sent them. */
function reason(next: string) {
  if (/[?&]save=/.test(next))
    return "Log in, or create a free reader account, to save this release. We will bring you straight back to it.";
  if (next !== "/")
    return "Please log in to continue. We will take you back to the page you asked for.";
  return "Welcome back. Log in to see the releases you have saved.";
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const nextPath = safeNext(next);
  return (
    <PortalShell
      portal="reader"
      title="Reader login"
      intro={<p>{reason(nextPath)}</p>}
      benefitsTitle="With a free reader account"
      benefits={[
        "Save releases to your shortlist and read them later",
        "Keep up to 500 releases in one place",
        "Reading and searching never need an account",
      ]}
      links={
        <>
          <PortalLink
            question="New here?"
            href={withNext(portals.reader.registerHref, nextPath)}
            label="Create a reader account"
          />
          <PortalLink
            question="Publishing a release?"
            href={portals.publisher.loginHref}
            label="Publisher login"
          />
        </>
      }
    >
      <LoginForm portal="reader" next={nextPath} />
    </PortalShell>
  );
}
