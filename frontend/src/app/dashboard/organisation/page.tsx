import type { Metadata } from "next";
import Link from "next/link";
import { AccentBar } from "@/components/AccentBar";
import { Notice } from "@/components/Notice";
import { requirePublisher, serverGet } from "@/lib/auth";
import type { Organisation } from "@/lib/types";
import { OrganisationForm } from "./OrganisationForm";

export const metadata: Metadata = { title: "Organisation profile" };

const statusNotice = {
  PENDING: {
    tone: "info" as const,
    title: "Waiting for verification",
    text: "Our team checks every new organisation. You can write drafts now and submit them once you are verified.",
  },
  VERIFIED: {
    tone: "success" as const,
    title: "Verified",
    text: "Your organisation is verified, so you can submit releases for review.",
  },
  SUSPENDED: {
    tone: "error" as const,
    title: "Suspended",
    text: "Your releases are hidden and new releases cannot be submitted. Please contact us.",
  },
};

export default async function OrganisationPage() {
  await requirePublisher("/dashboard/organisation");
  const { organisation } = await serverGet<{ organisation: Organisation }>("/organisation");
  const notice = statusNotice[organisation.status];

  return (
    <div className="page-container py-10 sm:py-14">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="space-y-3">
          <p className="text-sm">
            <Link href="/dashboard">Your releases</Link>
          </p>
          <AccentBar />
          <h1 className="text-3xl sm:text-4xl">Organisation profile</h1>
          <p className="text-charcoal">
            The boilerplate and media contact are copied into each new release; you can change them
            per release.
          </p>
        </div>
        <Notice tone={notice.tone} title={notice.title}>
          {notice.text}
        </Notice>
        <OrganisationForm organisation={organisation} />
      </div>
    </div>
  );
}
