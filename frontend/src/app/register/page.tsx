import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PortalLink, PortalShell } from "@/components/PortalShell";
import { RegisterForm } from "@/components/RegisterForm";
import { portals, withNext } from "@/lib/portals";
import { safeNext } from "@/lib/redirect";

export const metadata: Metadata = { title: "Create a reader account", robots: { index: false } };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const { role, next } = await searchParams;
  const nextPath = safeNext(next);
  // Old links to the combined form ("/register?role=publisher") go to the publisher portal.
  if (role === "publisher") redirect(withNext(portals.publisher.registerHref, nextPath));
  return (
    <PortalShell
      portal="reader"
      title="Create a reader account"
      intro={
        <p>
          A free account for people who follow news releases: journalists, researchers and anyone
          curious. It takes a minute.
        </p>
      }
      benefitsTitle="What you get"
      benefits={[
        "A personal shortlist of releases to come back to",
        "Saved releases on any device once you log in",
        "No newsletters and no tracking",
      ]}
      links={
        <>
          <PortalLink
            question="Already have an account?"
            href={withNext(portals.reader.loginHref, nextPath)}
            label="Reader login"
          />
          <PortalLink
            question="Want to publish releases?"
            href={portals.publisher.registerHref}
            label="Create a publisher account"
          />
        </>
      }
    >
      <RegisterForm kind="reader" next={nextPath} />
    </PortalShell>
  );
}
