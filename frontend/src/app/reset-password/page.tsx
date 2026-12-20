import type { Metadata } from "next";
import Link from "next/link";
import { FormShell } from "@/components/FormShell";
import { Notice } from "@/components/Notice";
import { ResetPasswordForm } from "./ResetPasswordForm";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";
  return (
    <FormShell title="Choose a new password" footer={<Link href="/login">Back to log in</Link>}>
      {value ? (
        <ResetPasswordForm token={value} />
      ) : (
        <Notice tone="error" title="This link is incomplete">
          Open the link from your email again, or{" "}
          <Link href="/forgot-password">ask for a new one</Link>.
        </Notice>
      )}
    </FormShell>
  );
}
