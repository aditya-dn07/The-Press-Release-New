"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { Field, Textarea } from "@/components/Field";
import { Notice } from "@/components/Notice";
import { apiSend } from "@/lib/api";
import { publicReleaseHref } from "@/lib/urls";

type PathParts = { slug: string | null; organisation: { slug: string } };
const pathOf = (r: PathParts) => (r.slug ? publicReleaseHref(r.organisation.slug, r.slug) : "");
import { refreshPublicPages } from "@/lib/revalidate";
import { useApiForm } from "@/lib/useApiForm";
import type { ReleaseStatus } from "@/lib/types";

const REASON_MIN = 20; // PRD FR-41, checked again by the backend

/** One reason form: reject (pending) or unpublish (published). */
function ReasonForm({
  id,
  kind,
  onDone,
}: {
  id: string;
  kind: "reject" | "unpublish";
  onDone: () => void;
}) {
  const { formRef, messageRef, submitting, errors, submit, clearField } = useApiForm();
  const [length, setLength] = useState(0);
  // Unpublishing cannot be undone (Withdrawn is final), so it asks once more.
  const [confirming, setConfirming] = useState(false);
  const label = kind === "reject" ? "Reason for rejecting" : "Reason for unpublishing";
  const hint =
    kind === "reject"
      ? "The publisher sees this and can fix the release and submit it again."
      : "Recorded in the release history. The release disappears from public pages.";

  return (
    <form
      method="post"
      ref={formRef}
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const reason = String(new FormData(e.currentTarget).get("reason") ?? "");
        if (kind === "unpublish" && !confirming && reason.trim().length >= REASON_MIN) {
          setConfirming(true);
          return;
        }
        setConfirming(false);
        void submit(async () => {
          const { release } = await apiSend<{ release: PathParts }>(
            "POST",
            `/admin/releases/${id}/${kind}`,
            { reason },
          );
          if (kind === "unpublish") await refreshPublicPages(pathOf(release));
          onDone();
        });
      }}
    >
      {errors.message && !errors.fields.reason && (
        <div ref={messageRef} tabIndex={-1}>
          <Notice tone="error" title={errors.message} />
        </div>
      )}
      <Field
        label={label}
        required
        hint={`${hint} At least ${REASON_MIN} characters.`}
        aside={`${length} characters`}
        error={errors.fields.reason}
      >
        {({ id: fieldId, describedBy, invalid }) => (
          <Textarea
            id={fieldId}
            name="reason"
            rows={4}
            maxLength={2000}
            aria-describedby={describedBy}
            invalid={invalid}
            onChange={(e) => {
              setLength(e.target.value.trim().length);
              clearField("reason");
            }}
          />
        )}
      </Field>
      {confirming ? (
        <div role="group" aria-label="Confirm unpublishing" className="space-y-3">
          <p className="text-sm font-semibold">
            Unpublish this release? It disappears from public pages and shortlists, and cannot be
            published again (the publisher can submit a copy).
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="danger" disabled={submitting} aria-busy={submitting}>
              {submitting ? "Unpublishing…" : "Yes, unpublish"}
            </Button>
            <Button variant="secondary" autoFocus onClick={() => setConfirming(false)}>
              Keep it published
            </Button>
          </div>
        </div>
      ) : (
        <Button type="submit" variant="danger" disabled={submitting} aria-busy={submitting}>
          {submitting
            ? kind === "reject"
              ? "Rejecting…"
              : "Unpublishing…"
            : kind === "reject"
              ? "Reject and email the publisher"
              : "Unpublish"}
        </Button>
      )}
    </form>
  );
}

/** The decision panel on the review page (FR-41, FR-43, FR-44). */
export function ReviewActions({
  id,
  publicPath,
  status,
  featured,
  organisationVerified,
}: {
  id: string;
  /** The public page, once the release has been published. */
  publicPath: string | null;
  status: ReleaseStatus;
  featured: boolean;
  organisationVerified: boolean;
}) {
  const router = useRouter();
  const {
    messageRef: approveRef,
    submitting: approving,
    errors: approveErrors,
    submit: submitApprove,
  } = useApiForm();
  const {
    messageRef: featureRef,
    submitting: featuring,
    errors: featureErrors,
    submit: submitFeature,
  } = useApiForm();
  const [message, setMessage] = useState<string | null>(null);
  // Updated as soon as the request succeeds, so the button never lags behind the refresh.
  const [isFeatured, setIsFeatured] = useState(featured);

  if (status === "PENDING") {
    return (
      <div className="space-y-6">
        {!organisationVerified && (
          <Notice tone="info" title="Organisation not verified">
            Verify the organisation before approving this release.
          </Notice>
        )}
        {approveErrors.message && (
          <div ref={approveRef} tabIndex={-1}>
            <Notice tone="error" title={approveErrors.message} />
          </div>
        )}
        <Button
          className="w-full"
          disabled={approving || !organisationVerified}
          aria-busy={approving}
          onClick={() =>
            void submitApprove(
              async () => {
                const { release } = await apiSend<{ release: PathParts }>(
                  "POST",
                  `/admin/releases/${id}/approve`,
                );
                await refreshPublicPages(pathOf(release));
                router.push("/admin?done=approved");
                router.refresh();
              },
              { focus: "message" },
            )
          }
        >
          {approving ? "Publishing…" : "Approve and publish"}
        </Button>
        <div className="border-t border-line pt-6">
          <ReasonForm
            id={id}
            kind="reject"
            onDone={() => {
              router.push("/admin?done=rejected");
              router.refresh();
            }}
          />
        </div>
      </div>
    );
  }

  if (status === "PUBLISHED") {
    return (
      <div className="space-y-6">
        <div aria-live="polite">{message && <Notice tone="success" title={message} />}</div>
        <p>{publicPath && <Link href={publicPath}>Open the public page</Link>}</p>
        <div className="space-y-2">
          <p className="text-sm text-muted">
            {isFeatured
              ? "This release is featured on the homepage."
              : "Featured releases appear on the homepage."}
          </p>
          {featureErrors.message && (
            <div ref={featureRef} tabIndex={-1}>
              <Notice tone="error" title={featureErrors.message} />
            </div>
          )}
          <Button
            variant="secondary"
            disabled={featuring}
            aria-busy={featuring}
            onClick={() =>
              void submitFeature(
                async () => {
                  await apiSend("POST", `/admin/releases/${id}/feature`, {
                    featured: !isFeatured,
                  });
                  if (publicPath) await refreshPublicPages(publicPath);
                  setMessage(
                    isFeatured ? "Removed from the homepage." : "Featured on the homepage.",
                  );
                  setIsFeatured(!isFeatured);
                  router.refresh();
                },
                { focus: "message" },
              )
            }
          >
            {isFeatured ? "Stop featuring" : "Feature on homepage"}
          </Button>
        </div>
        <div className="border-t border-line pt-6">
          <ReasonForm
            id={id}
            kind="unpublish"
            onDone={() => {
              setMessage("Release unpublished.");
              router.refresh();
            }}
          />
        </div>
      </div>
    );
  }

  const text: Partial<Record<ReleaseStatus, string>> = {
    DRAFT: "The publisher is still working on this draft.",
    REJECTED: "Rejected. The publisher can edit it and submit it again.",
    WITHDRAWN: "Unpublished. It is hidden from public pages and shortlists.",
  };
  return (
    <div className="space-y-4">
      <div aria-live="polite">{message && <Notice tone="success" title={message} />}</div>
      <p>{text[status]}</p>
    </div>
  );
}
