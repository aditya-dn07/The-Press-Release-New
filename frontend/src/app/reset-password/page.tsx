import type { Metadata } from "next";
import Link from "next/link";
import { FormShell } from "@/components/FormShell";
import { Notice } from "@/components/Notice";
import { portalFrom, portals } from "@/lib/portals";
import { ResetPasswordForm } from "./ResetPasswordForm";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token, portal: portalParam } = await searchParams;
  const portal = portalFrom(portalParam);
  const value = typeof token === "string" ? token : "";
  return (
    <FormShell
      title="Choose a new password"
      footer={
        <Link href={portals[portal].loginHref} className="inline-flex min-h-11 items-center">
          Back to {portals[portal].label}
        </Link>
      }
    >
      {value ? (
        <ResetPasswordForm token={value} portal={portal} />
      ) : (
        <Notice tone="error" title="This link is incomplete">
          Open the link from your email again, or{" "}
          <Link href={`/forgot-password?portal=${portal}`}>ask for a new one</Link>.
        </Notice>
      )}
    </FormShell>
  );
}
