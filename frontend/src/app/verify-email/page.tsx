import type { Metadata } from "next";
import { FormShell } from "@/components/FormShell";
import { VerifyEmail } from "./VerifyEmail";

export const metadata: Metadata = { title: "Confirm your email" };

export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  const { token } = await searchParams;
  return (
    <FormShell title="Confirm your email address">
      <VerifyEmail token={typeof token === "string" ? token : ""} />
    </FormShell>
  );
}
