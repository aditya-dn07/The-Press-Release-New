import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";
import { PortalShell } from "@/components/PortalShell";
import { safeNext } from "@/lib/redirect";

// Not linked from the public header or footer (PRD 4.1). No register and no password reset:
// the admin login is set in the server settings (TRD 7.5).
export const metadata: Metadata = {
  title: "Admin login",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  const { next } = await searchParams;
  const nextPath = safeNext(next);
  return (
    <PortalShell
      portal="admin"
      title="Admin login"
      intro={<p>For the editorial team only. Log in to review releases and organisations.</p>}
      benefitsTitle="In the admin area"
      benefits={[
        "Approve, reject, feature and unpublish releases",
        "Verify, suspend and reactivate organisations",
        "Every decision is recorded with who, when and why",
      ]}
      links={
        <p className="text-muted">
          The admin email and password are set in the server settings. There is no sign up or
          password reset here.
        </p>
      }
    >
      <LoginForm portal="admin" next={nextPath} />
    </PortalShell>
  );
}
