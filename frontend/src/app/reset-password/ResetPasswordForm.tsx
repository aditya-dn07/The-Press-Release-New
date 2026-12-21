"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Field } from "@/components/Field";
import { Notice } from "@/components/Notice";
import { PasswordInput } from "@/components/PasswordInput";
import { apiSend } from "@/lib/api";
import { portals } from "@/lib/portals";
import { formValues, useApiForm } from "@/lib/useApiForm";

export function ResetPasswordForm({
  token,
  portal,
}: {
  token: string;
  portal: "reader" | "publisher";
}) {
  const [done, setDone] = useState<string | null>(null);
  const { formRef, messageRef, submitting, errors, submit, clearField } = useApiForm();

  if (done) {
    return (
      <div className="space-y-5">
        <Notice tone="success" title={done} />
        <ButtonLink href={portals[portal].loginHref}>Go to {portals[portal].label}</ButtonLink>
      </div>
    );
  }

  const tokenProblem = errors.message && !errors.fields.password;

  return (
    <form
      method="post"
      ref={formRef}
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const { password } = formValues(e.currentTarget);
        void submit(async () => {
          const res = await apiSend<{ message: string }>("POST", "/auth/reset-password", {
            token,
            password,
          });
          setDone(res.message);
        });
      }}
    >
      {errors.message && (
        <div ref={messageRef} tabIndex={-1}>
          <Notice tone="error" title={errors.message}>
            {tokenProblem && (
              <Link href={`/forgot-password?portal=${portal}`}>Ask for a new link</Link>
            )}
          </Notice>
        </div>
      )}
      <Field label="New password" hint="At least 10 characters." error={errors.fields.password}>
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
        {submitting ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
