import type { Metadata } from "next";
import Link from "next/link";
import { AccentBar } from "@/components/AccentBar";
import { ReleaseForm } from "@/components/ReleaseForm";
import { requirePublisher } from "@/lib/auth";
import { releaseFormProps } from "../../releaseFormProps";

export const metadata: Metadata = { title: "New release" };

export default async function NewReleasePage() {
  const user = await requirePublisher("/dashboard/releases/new");
  const props = await releaseFormProps(user);

  return (
    <div className="page-container py-10 sm:py-14">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="space-y-3">
          <p className="text-sm">
            <Link href="/dashboard">Your releases</Link>
          </p>
          <AccentBar />
          <h1 className="text-3xl sm:text-4xl">New release</h1>
          <p className="text-charcoal">
            Fields marked required are needed to submit. You can save a draft at any time; only an
            industry and a region are needed for that.
          </p>
        </div>
        <ReleaseForm release={null} {...props} />
      </div>
    </div>
  );
}
