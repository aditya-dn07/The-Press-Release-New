import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccentBar } from "@/components/AccentBar";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { Notice } from "@/components/Notice";
import { ReleaseArticle } from "@/components/ReleaseArticle";
import { ReleaseForm } from "@/components/ReleaseForm";
import { ApiError } from "@/lib/api";
import { requirePublisher, serverGet } from "@/lib/auth";
import type { Release, ReleaseStatus } from "@/lib/types";
import { ReleaseRowActions } from "../../../ReleaseRowActions";
import { releaseFormProps } from "../../../releaseFormProps";

export const metadata: Metadata = { title: "Edit release" };

const lockedText: Partial<Record<ReleaseStatus, string>> = {
  PENDING:
    "This release is waiting for review, so it cannot be changed. We will email you when it is published or if anything needs changing.",
  PUBLISHED:
    "Published releases cannot be edited. To make a correction, duplicate it as a new draft, or contact us to unpublish it.",
  WITHDRAWN:
    "This release was unpublished. You can duplicate it as a new draft and submit it again.",
};

export default async function EditReleasePage({
  params,
  searchParams,
}: PageProps<"/dashboard/releases/[id]/edit">) {
  const { id } = await params;
  const query = await searchParams;
  const user = await requirePublisher(`/dashboard/releases/${id}/edit`);

  let release: Release;
  try {
    ({ release } = await serverGet<{ release: Release }>(`/releases/${id}`));
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  return (
    <div className="page-container py-10 sm:py-14">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="space-y-3">
          <p className="text-sm">
            <Link href="/dashboard">Your releases</Link>
          </p>
          <AccentBar />
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl sm:text-4xl">
              {release.editable ? "Edit release" : "Release"}
            </h1>
            <Badge status={release.status} />
          </div>
        </div>

        {query.duplicated && (
          <Notice tone="success" title="Copied as a new draft.">
            Make your changes and save or submit it. The original is unchanged.
          </Notice>
        )}
        {release.status === "REJECTED" && (
          <Notice tone="error" title="Changes requested by our team">
            <p>{release.rejectionReason ?? "No reason was given."}</p>
            <p className="mt-1">
              Saving your changes turns this back into a draft you can submit again.
            </p>
          </Notice>
        )}

        {release.editable ? (
          <ReleaseForm release={release} {...await releaseFormProps(user)} />
        ) : (
          <ReadOnlyRelease release={release} />
        )}
      </div>
    </div>
  );
}

function ReadOnlyRelease({ release: r }: { release: Release }) {
  return (
    <div className="space-y-6">
      <Notice tone="info">{lockedText[r.status]}</Notice>
      <ReleaseRowActions id={r.id} title={r.title} status={r.status} showOpen={false} />
      <Card className="p-6 sm:p-8">
        <ReleaseArticle release={r} headingLevel={2} />
      </Card>
      {r.status === "PUBLISHED" && (
        <p>
          <Link href={`/releases/${r.slug}`}>See the public page</Link> ·{" "}
          <Link href="/contact?topic=unpublish">Ask us to unpublish it</Link>
        </p>
      )}
    </div>
  );
}
