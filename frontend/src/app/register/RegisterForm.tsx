"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Field, Input } from "@/components/Field";
import { Notice } from "@/components/Notice";
import { PasswordInput } from "@/components/PasswordInput";
import { useSession } from "@/components/SessionProvider";
import { apiSend } from "@/lib/api";
import type { User } from "@/lib/types";
import { formValues, useApiForm } from "@/lib/useApiForm";

type Role = "READER" | "PUBLISHER";

const roleOptions: { value: Role; label: string; hint: string }[] = [
  { value: "READER", label: "Reader", hint: "Save releases to read later" },
  { value: "PUBLISHER", label: "Publisher", hint: "Publish releases for an organisation" },
];

export function RegisterForm({ initialRole, next }: { initialRole: Role; next: string }) {
  const router = useRouter();
  const { refresh } = useSession();
  const [role, setRole] = useState<Role>(initialRole);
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
        <ButtonLink href={next === "/" && created.user.role === "PUBLISHER" ? "/dashboard" : next}>
          Continue
        </ButtonLink>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const values = formValues(e.currentTarget);
        void submit(async () => {
          const res = await apiSend<{ user: User; verificationEmailSent: boolean }>(
            "POST",
            "/auth/register",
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
          <Notice tone="error" title={errors.message} />
        </div>
      )}

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold text-navy">I am a</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {roleOptions.map((option) => (
            <label
              key={option.value}
              className={`flex min-h-11 cursor-pointer gap-3 rounded-card border p-3 ${
                role === option.value ? "border-brand bg-brand-tint" : "border-line bg-white"
              }`}
            >
              <input
                type="radio"
                name="role"
                value={option.value}
                checked={role === option.value}
                onChange={() => setRole(option.value)}
                className="mt-1 size-4 accent-brand"
              />
              <span>
                <span className="block font-semibold text-navy">{option.label}</span>
                <span className="block text-sm text-muted">{option.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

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

      {role === "PUBLISHER" && (
        <fieldset className="space-y-5 border-t border-line pt-5">
          <legend className="sr-only">Your organisation</legend>
          <p
            className="text-sm font-semibold uppercase tracking-label text-muted"
            aria-hidden="true"
          >
            Your organisation
          </p>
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

      <Button type="submit" disabled={submitting} aria-busy={submitting} className="w-full">
        {submitting ? "Creating your account…" : "Create account"}
      </Button>
    </form>
  );
}
