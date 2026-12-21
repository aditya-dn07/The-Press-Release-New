import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loginUrl } from "@/lib/portals";
import { AccentBar } from "@/components/AccentBar";
import { Card } from "@/components/Card";
import { Eyebrow } from "@/components/Eyebrow";
import { Notice } from "@/components/Notice";
import { getCurrentUser } from "@/lib/auth";
import { NameForm, PasswordForm } from "./AccountForms";

export const metadata: Metadata = { title: "Your account" };

const roleLabel = { READER: "Reader", PUBLISHER: "Publisher", ADMIN: "Administrator" } as const;
const orgStatusLabel = {
  PENDING: "Waiting for verification by our team",
  VERIFIED: "Verified",
  SUSPENDED: "Suspended. Please contact us.",
} as const;

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginUrl("/account"));

  return (
    <div className="page-container py-10 sm:py-16">
      <div className="mx-auto max-w-2xl space-y-8">
        <div className="space-y-3">
          <AccentBar />
          <h1 className="text-3xl sm:text-4xl">Your account</h1>
        </div>

        <Card className="p-6">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt>
                <Eyebrow tone="muted">Email</Eyebrow>
              </dt>
              <dd className="mt-1 break-words">
                {user.email}
                <span className="block text-sm text-muted">
                  {user.emailVerified ? "Confirmed" : "Not confirmed yet"}
                </span>
              </dd>
            </div>
            <div>
              <dt>
                <Eyebrow tone="muted">Account type</Eyebrow>
              </dt>
              <dd className="mt-1">{roleLabel[user.role]}</dd>
            </div>
            {user.organisation && (
              <div className="sm:col-span-2">
                <dt>
                  <Eyebrow tone="muted">Organisation</Eyebrow>
                </dt>
                <dd className="mt-1">
                  {user.organisation.name}
                  <span className="block text-sm text-muted">
                    {orgStatusLabel[user.organisation.status]}
                  </span>
                </dd>
              </div>
            )}
          </dl>
          <p className="mt-5 border-t border-line pt-4">
            <Link href="/shortlist">Your shortlist</Link>
            {user.role === "PUBLISHER" && (
              <>
                {" · "}
                <Link href="/dashboard">Your releases</Link>
              </>
            )}
          </p>
        </Card>

        <section aria-labelledby="name-heading" className="space-y-3">
          <h2 id="name-heading" className="text-2xl">
            Your name
          </h2>
          <Card className="p-6">
            <NameForm initialName={user.name} />
          </Card>
        </section>

        <section aria-labelledby="password-heading" className="space-y-3">
          <h2 id="password-heading" className="text-2xl">
            {user.role === "ADMIN" ? "Password" : "Change password"}
          </h2>
          <Card className="p-6">
            {user.role === "ADMIN" ? (
              <Notice tone="info" title="The admin password is managed in the server settings">
                It is set by <code>ADMIN_PASSWORD</code> in the backend&rsquo;s environment settings
                and takes effect when the backend restarts, so it cannot be changed on this page.
              </Notice>
            ) : (
              <PasswordForm />
            )}
          </Card>
        </section>
      </div>
    </div>
  );
}
