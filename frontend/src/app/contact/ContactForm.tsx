"use client";

import { useState } from "react";
import { Button } from "@/components/Button";
import { Field, Input, Textarea } from "@/components/Field";
import { Notice } from "@/components/Notice";
import { useSession } from "@/components/SessionProvider";
import { apiSend } from "@/lib/api";
import { formValues, useApiForm } from "@/lib/useApiForm";

/** FR-15: emailed to the site owner. `website` is a honeypot that people never see. */
export function ContactForm({ defaultSubject = "" }: { defaultSubject?: string }) {
  const { formRef, messageRef, submitting, errors, submit, clearField } = useApiForm();
  const [sent, setSent] = useState<string | null>(null);
  // Logged-in visitors do not have to type their name and email again.
  const { user } = useSession();

  if (sent) {
    return (
      <div tabIndex={-1} ref={(el) => el?.focus()}>
        <Notice tone="success" title="Message sent">
          {sent}
        </Notice>
      </div>
    );
  }

  return (
    <form
      method="post"
      key={user?.id ?? "visitor"}
      ref={formRef}
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const values = formValues(e.currentTarget);
        void submit(async () => {
          const res = await apiSend<{ message: string }>("POST", "/contact", values);
          setSent(res.message);
        });
      }}
    >
      {errors.message && (
        <div ref={messageRef} tabIndex={-1}>
          <Notice tone="error" title={errors.message} />
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Your name" required error={errors.fields.name}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              name="name"
              defaultValue={user?.name}
              autoComplete="name"
              maxLength={100}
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
              defaultValue={user?.email}
              inputMode="email"
              autoComplete="email"
              maxLength={254}
              aria-describedby={describedBy}
              invalid={invalid}
              onChange={() => clearField("email")}
            />
          )}
        </Field>
      </div>
      <Field label="Subject" required error={errors.fields.subject}>
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            name="subject"
            maxLength={150}
            defaultValue={defaultSubject}
            aria-describedby={describedBy}
            invalid={invalid}
            onChange={() => clearField("subject")}
          />
        )}
      </Field>
      <Field label="Message" required error={errors.fields.message}>
        {({ id, describedBy, invalid }) => (
          <Textarea
            id={id}
            name="message"
            rows={7}
            maxLength={5000}
            aria-describedby={describedBy}
            invalid={invalid}
            onChange={() => clearField("message")}
          />
        )}
      </Field>
      {/* Honeypot: off-screen and skipped by keyboard and screen readers. */}
      <div aria-hidden="true" className="sr-only">
        <label htmlFor="contact-website">Leave this empty</label>
        <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <Button type="submit" disabled={submitting} aria-busy={submitting}>
        {submitting ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
