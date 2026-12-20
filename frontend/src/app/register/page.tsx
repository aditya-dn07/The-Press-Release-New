import type { Metadata } from "next";
import Link from "next/link";
import { FormShell } from "@/components/FormShell";
import { safeNext } from "@/lib/redirect";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const { role, next } = await searchParams;
  const nextPath = safeNext(next);
  return (
    <FormShell
      title="Create an account"
      intro="Readers can save releases to a shortlist. Publishers can submit releases for review."
      footer={
        <>
          Already have an account?{" "}
          <Link href={`/login${nextPath !== "/" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}>
            Log in
          </Link>
        </>
      }
    >
      <RegisterForm initialRole={role === "publisher" ? "PUBLISHER" : "READER"} next={nextPath} />
    </FormShell>
  );
}
