import type { Metadata } from "next";
import { PortalLink, PortalShell } from "@/components/PortalShell";
import { RegisterForm } from "@/components/RegisterForm";
import { portals, withNext } from "@/lib/portals";
import { safeNext } from "@/lib/redirect";

export const metadata: Metadata = {
  title: "Create a publisher account",
  description:
    "Register your organisation to publish press releases. Every release is checked by our editors before it goes live.",
  robots: { index: false },
};

export default async function PublisherRegisterPage({
  searchParams,
}: PageProps<"/publisher/register">) {
  const { next } = await searchParams;
  const nextPath = safeNext(next);
  return (
    <PortalShell
      portal="publisher"
      title="Create a publisher account"
      intro={
        <p>
          Register your organisation to publish press releases. You can start writing straight away;
          our team verifies your organisation before your first release is submitted.
        </p>
      }
      benefitsTitle="Why publish with us"
      benefits={[
        "Every release is checked by an editor before it is published",
        "Clean, readable release pages that are easy to share",
        "Found by industry, region and search in our archive",
      ]}
      links={
        <>
          <PortalLink
            question="Already registered?"
            href={withNext(portals.publisher.loginHref, nextPath)}
            label="Publisher login"
          />
          <PortalLink
            question="Only want to read and save releases?"
            href={portals.reader.registerHref}
            label="Create a reader account"
          />
        </>
      }
    >
      <RegisterForm kind="publisher" next={nextPath} />
    </PortalShell>
  );
}
