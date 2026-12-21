"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Field, Input } from "@/components/Field";
import { Notice } from "@/components/Notice";
import { PasswordInput } from "@/components/PasswordInput";
import { useSession } from "@/components/SessionProvider";
import { apiSend } from "@/lib/api";
import type { User } from "@/lib/types";
import { portals, withNext } from "@/lib/portals";
import { formValues, useApiForm } from "@/lib/useApiForm";

/** Register form for one portal. There is no role choice: each portal registers one role. */
export function RegisterForm({ kind, next }: { kind: "reader" | "publisher"; next: string }) {
  const router = useRouter();
  const { refresh } = useSession();
  const [created, setCreated] = useState<{ user: User; emailSent: boolean } | null>(null);
  const { formRef, messageRef, submitting, errors, submit, clearField } = useApiForm();

  if (created) {
    return (
      // Focused when shown, so it scrolls into view and is announced (the form above it is gone).
      <div className="space-y-5 focus:outline-none" tabIndex={-1} ref={(el) => el?.focus()}>
        <Notice tone="success" title="Your account is ready">
          {created.emailSent ? (
            <>
              We have sent a link to <strong>{created.user.email}</strong>. Please open it to
              confirm your email address.
            </>
          ) : (
            <>
              We could not send the confirmation email just now. You can ask for a new link from the
              banner at the top of the page.
            </>
          )}
        </Notice>
        {created.user.role === "PUBLISHER" && (
          <p className="text-sm text-charcoal">
            You can start writing drafts straight away. Before you can submit a release, our team
            needs to verify your organisation; we will email you when that is done.
          </p>
        )}
        <ButtonLink href={next === "/" ? portals[kind].home : next}>Continue</ButtonLink>
      </div>
    );
  }

  return (
    <form
      method="post"
      ref={formRef}
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const values = formValues(e.currentTarget);
        void submit(async () => {
          const res = await apiSend<{ user: User; verificationEmailSent: boolean }>(
            "POST",
            `/auth/register/${kind}`,
            values,
          );
          await refresh();
          router.refresh();
          setCreated({ user: res.user, emailSent: res.verificationEmailSent });
        });
      }}
    >
      {errors.message && (
        <div ref={messageRef} tabIndex={-1}>
          <Notice tone="error" title={errors.message}>
            {errors.code === "EMAIL_TAKEN" && (
              <Link
                href={withNext(portals[kind].loginHref, next)}
                className="inline-flex min-h-11 items-center font-semibold"
              >
                Log in instead
              </Link>
            )}
          </Notice>
        </div>
      )}

      <Field label="Your name" required error={errors.fields.name}>
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            name="name"
            autoComplete="name"
            aria-describedby={describedBy}
            invalid={invalid}
            onChange={() => clearField("name")}
          />
        )}
      </Field>

      {kind === "publisher" && (
        <fieldset className="space-y-5">
          <legend className="sr-only">Your organisation</legend>
          <Field label="Organisation name" required error={errors.fields.organisationName}>
            {({ id, describedBy, invalid }) => (
              <Input
                id={id}
                name="organisationName"
                autoComplete="organization"
                aria-describedby={describedBy}
                invalid={invalid}
                onChange={() => clearField("organisationName")}
              />
            )}
          </Field>
          <Field
            label="Website"
            hint="For example example.co.nz"
            error={errors.fields.organisationWebsite}
          >
            {({ id, describedBy, invalid }) => (
              <Input
                id={id}
                name="organisationWebsite"
                inputMode="url"
                autoComplete="url"
                aria-describedby={describedBy}
                invalid={invalid}
                onChange={() => clearField("organisationWebsite")}
              />
            )}
          </Field>
        </fieldset>
      )}

      {kind === "publisher" && (
        <p
          className="border-t border-line pt-5 text-sm font-semibold uppercase tracking-label text-muted"
          aria-hidden="true"
        >
          Your login
        </p>
      )}

      <Field label="Email address" required error={errors.fields.email}>
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            aria-describedby={describedBy}
            invalid={invalid}
            onChange={() => clearField("email")}
          />
        )}
      </Field>

      <Field
        label="Password"
        required
        hint="At least 10 characters. A short sentence is easy to remember."
        error={errors.fields.password}
      >
        {({ id, describedBy, invalid }) => (
          <PasswordInput
            id={id}
            name="password"
            autoComplete="new-password"
            aria-describedby={describedBy}
            invalid={invalid}
            onChange={() => clearField("password")}
          />
        )}
      </Field>

      <Button type="submit" disabled={submitting} aria-busy={submitting} className="w-full">
        {submitting
          ? "Creating your account…"
          : kind === "publisher"
            ? "Create publisher account"
            : "Create reader account"}
      </Button>
    </form>
  );
}
