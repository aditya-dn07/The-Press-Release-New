"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { Field, Input } from "@/components/Field";
import { Notice } from "@/components/Notice";
import { PasswordInput } from "@/components/PasswordInput";
import { useSession } from "@/components/SessionProvider";
import { apiSend } from "@/lib/api";
import { formValues, useApiForm } from "@/lib/useApiForm";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const { refresh } = useSession();
  const { formRef, messageRef, submitting, errors, submit, clearField } = useApiForm();

  return (
    <form
      ref={formRef}
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const values = formValues(e.currentTarget);
        void submit(async () => {
          await apiSend("POST", "/auth/login", values);
          await refresh();
          router.push(next);
          router.refresh();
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
            autoComplete="email"
            inputMode="email"
            aria-describedby={describedBy}
            invalid={invalid}
            onChange={() => clearField("email")}
          />
        )}
      </Field>

      <Field label="Password" error={errors.fields.password}>
        {({ id, describedBy, invalid }) => (
          <PasswordInput
            id={id}
            name="password"
            autoComplete="current-password"
            aria-describedby={describedBy}
            invalid={invalid}
            onChange={() => clearField("password")}
          />
        )}
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Button type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting ? "Logging in…" : "Log in"}
        </Button>
        <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm">
          Forgot your password?
        </Link>
      </div>
    </form>
  );
}
