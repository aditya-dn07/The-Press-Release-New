"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Field, Input } from "@/components/Field";
import { Notice } from "@/components/Notice";
import { apiSend } from "@/lib/api";
import { portals } from "@/lib/portals";
import { formValues, useApiForm } from "@/lib/useApiForm";

export function ForgotPasswordForm({ portal }: { portal: "reader" | "publisher" }) {
  const [sent, setSent] = useState<string | null>(null);
  const { formRef, messageRef, submitting, errors, submit, clearField } = useApiForm();

  if (sent)
    return (
      <div className="space-y-4">
        <Notice tone="success" title="Check your email">
          {sent}
        </Notice>
        <ButtonLink href={portals[portal].loginHref} variant="secondary">
          Back to {portals[portal].label}
        </ButtonLink>
      </div>
    );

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
          const res = await apiSend<{ message: string }>("POST", "/auth/forgot-password", values);
          setSent(res.message);
        });
      }}
    >
      {errors.message && (
        <div ref={messageRef} tabIndex={-1}>
          <Notice tone="error" title={errors.message} />
        </div>
      )}
      <Field label="Email address" error={errors.fields.email}>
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
      <Button type="submit" disabled={submitting} aria-busy={submitting} className="w-full">
        {submitting ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}
