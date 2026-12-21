import type { Metadata } from "next";
import Link from "next/link";
import { FormShell } from "@/components/FormShell";
import { portalFrom, portals } from "@/lib/portals";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export const metadata: Metadata = { title: "Forgot your password?", robots: { index: false } };

// Shared by readers and publishers; ?portal= picks the login page to go back to.
export default async function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  const portal = portalFrom((await searchParams).portal);
  return (
    <FormShell
      title="Forgot your password?"
      intro="Enter the email address you registered with and we will send you a link to choose a new password."
      footer={
        <Link href={portals[portal].loginHref} className="inline-flex min-h-11 items-center">
          Back to {portals[portal].label}
        </Link>
      }
    >
      <ForgotPasswordForm portal={portal} />
    </FormShell>
  );
}
