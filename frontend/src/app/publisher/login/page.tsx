import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";
import { PortalLink, PortalShell } from "@/components/PortalShell";
import { portals, withNext } from "@/lib/portals";
import { safeNext } from "@/lib/redirect";

export const metadata: Metadata = { title: "Publisher login", robots: { index: false } };

export default async function PublisherLoginPage({ searchParams }: PageProps<"/publisher/login">) {
  const { next } = await searchParams;
  const nextPath = safeNext(next);
  return (
    <PortalShell
      portal="publisher"
      title="Publisher login"
      intro={
        <p>
          {nextPath !== "/"
            ? "Please log in to continue. We will take you back to the page you asked for."
            : "Log in to write, submit and track your organisation's press releases."}
        </p>
      }
      benefitsTitle="Your publisher dashboard"
      benefits={[
        "Write releases with headings, lists, quotes and images",
        "Submit for review and see each release's status",
        "Read the editor's notes and resubmit in a few clicks",
      ]}
      links={
        <>
          <PortalLink
            question="New publisher?"
            href={withNext(portals.publisher.registerHref, nextPath)}
            label="Create a publisher account"
          />
          <PortalLink
            question="Just reading?"
            href={portals.reader.loginHref}
            label="Reader login"
          />
        </>
      }
    >
      <LoginForm portal="publisher" next={nextPath} />
    </PortalShell>
  );
}
