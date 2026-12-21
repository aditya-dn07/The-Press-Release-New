"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { Field, Input } from "@/components/Field";
import { Notice } from "@/components/Notice";
import { PasswordInput } from "@/components/PasswordInput";
import { useSession } from "@/components/SessionProvider";
import { apiSend } from "@/lib/api";
import { formValues, useApiForm } from "@/lib/useApiForm";

export function NameForm({ initialName }: { initialName: string }) {
  const router = useRouter();
  const { refresh } = useSession();
  const [saved, setSaved] = useState(false);
  const { formRef, messageRef, submitting, errors, submit, clearField } = useApiForm();

  return (
    <form
      method="post"
      ref={formRef}
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const values = formValues(e.currentTarget);
        setSaved(false);
        void submit(async () => {
          await apiSend("PATCH", "/me", values);
          setSaved(true);
          await refresh();
          router.refresh();
        });
      }}
    >
      {errors.message && (
        <div ref={messageRef} tabIndex={-1}>
          <Notice tone="error" title={errors.message} />
        </div>
      )}
      {saved && <Notice tone="success" title="Your name has been updated." />}
      <Field label="Name" error={errors.fields.name}>
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            name="name"
            autoComplete="name"
            defaultValue={initialName}
            aria-describedby={describedBy}
            invalid={invalid}
            onChange={() => {
              clearField("name");
              setSaved(false);
            }}
          />
        )}
      </Field>
      <Button type="submit" variant="secondary" disabled={submitting} aria-busy={submitting}>
        {submitting ? "Saving…" : "Save name"}
      </Button>
    </form>
  );
}

export function PasswordForm() {
  const [saved, setSaved] = useState<string | null>(null);
  const { formRef, messageRef, submitting, errors, submit, clearField } = useApiForm();

  return (
    <form
      method="post"
      ref={formRef}
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const values = formValues(form);
        setSaved(null);
        void submit(async () => {
          const res = await apiSend<{ message: string }>("POST", "/me/password", values);
          form.reset();
          setSaved(res.message);
        });
      }}
    >
      {errors.message && (
        <div ref={messageRef} tabIndex={-1}>
          <Notice tone="error" title={errors.message} />
        </div>
      )}
      {saved && <Notice tone="success" title={saved} />}
      <Field label="Current password" error={errors.fields.currentPassword}>
        {({ id, describedBy, invalid }) => (
          <PasswordInput
            id={id}
            name="currentPassword"
            autoComplete="current-password"
            aria-describedby={describedBy}
            invalid={invalid}
            onChange={() => clearField("currentPassword")}
          />
        )}
      </Field>
      <Field label="New password" hint="At least 10 characters." error={errors.fields.newPassword}>
        {({ id, describedBy, invalid }) => (
          <PasswordInput
            id={id}
            name="newPassword"
            autoComplete="new-password"
            aria-describedby={describedBy}
            invalid={invalid}
            onChange={() => clearField("newPassword")}
          />
        )}
      </Field>
      <Button type="submit" variant="secondary" disabled={submitting} aria-busy={submitting}>
        {submitting ? "Saving…" : "Change password"}
      </Button>
    </form>
  );
}
