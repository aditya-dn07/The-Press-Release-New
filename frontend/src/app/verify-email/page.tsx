import type { Metadata } from "next";
import { FormShell } from "@/components/FormShell";
import { portalFrom } from "@/lib/portals";
import { VerifyEmail } from "./VerifyEmail";

export const metadata: Metadata = { title: "Confirm your email" };

export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  const { token, portal } = await searchParams;
  return (
    <FormShell title="Confirm your email address">
      <VerifyEmail token={typeof token === "string" ? token : ""} portal={portalFrom(portal)} />
    </FormShell>
  );
}
