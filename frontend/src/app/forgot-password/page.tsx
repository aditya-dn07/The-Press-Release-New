import type { Metadata } from "next";
import Link from "next/link";
import { FormShell } from "@/components/FormShell";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export const metadata: Metadata = { title: "Forgot your password?" };

export default function ForgotPasswordPage() {
  return (
    <FormShell
      title="Forgot your password?"
      intro="Enter the email address you registered with and we will send you a link to choose a new password."
      footer={<Link href="/login">Back to log in</Link>}
    >
      <ForgotPasswordForm />
    </FormShell>
  );
}
