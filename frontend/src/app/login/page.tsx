import type { Metadata } from "next";
import Link from "next/link";
import { FormShell } from "@/components/FormShell";
import { safeNext } from "@/lib/redirect";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const nextPath = safeNext(next);
  // Sent here by a Save button (FR-21): say why.
  const savingRelease = /[?&]save=/.test(nextPath);
  return (
    <FormShell
      title="Log in"
      intro={
        savingRelease
          ? "Log in, or create a free account, to save this release. We will bring you straight back to it."
          : "Welcome back. Log in to manage your releases or your saved list."
      }
      footer={
        <>
          New here?{" "}
          <Link
            href={`/register${nextPath !== "/" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
          >
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm next={nextPath} />
    </FormShell>
  );
}
