"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { Field, Input } from "@/components/Field";
import { Notice } from "@/components/Notice";
import { PasswordInput } from "@/components/PasswordInput";
import { useSession } from "@/components/SessionProvider";
import { apiSend } from "@/lib/api";
import { portals, withNext, type Portal } from "@/lib/portals";
import { formValues, useApiForm } from "@/lib/useApiForm";

/** Login form for one portal. `next` is where to go afterwards (already checked as same-site). */
export function LoginForm({ portal, next }: { portal: Portal; next: string }) {
  const router = useRouter();
  const { refresh } = useSession();
  const { formRef, messageRef, submitting, errors, submit, clearField } = useApiForm();
  // A reader or publisher who used the other portal is told which one to use (after the
  // password was checked by the backend), with a link that keeps the return address.
  const rightPortal = errors.fields.portal as "reader" | "publisher" | undefined;
  const destination = next === "/" ? portals[portal].home : next;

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
          await apiSend("POST", "/auth/login", { ...values, portal });
          await refresh();
          router.push(destination);
          router.refresh();
        });
      }}
    >
      {errors.message && (
        <div ref={messageRef} tabIndex={-1}>
          <Notice tone="error" title={errors.message}>
            {errors.code === "NOT_REGISTERED" && portals[portal].registerHref && (
              <Link
                href={withNext(portals[portal].registerHref, next)}
                className="inline-flex min-h-11 items-center font-semibold"
              >
                {portal === "publisher" ? "Create a publisher account" : "Create a reader account"}
              </Link>
            )}
            {errors.code === "WRONG_PASSWORD" && (
              <Link
                href={`/forgot-password?portal=${portal}`}
                className="inline-flex min-h-11 items-center font-semibold"
              >
                Reset your password
              </Link>
            )}
            {rightPortal && portals[rightPortal] && (
              <Link
                href={withNext(portals[rightPortal].loginHref, next)}
                className="inline-flex min-h-11 items-center font-semibold"
              >
                Go to {portals[rightPortal].label}
              </Link>
            )}
          </Notice>
        </div>
      )}

      <Field label="Email address" error={errors.fields.email}>
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            name="email"
            type="email"
            autoComplete={portal === "admin" ? "username" : "email"}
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
        {portal !== "admin" && (
          <Link
            href={`/forgot-password?portal=${portal}`}
            className="inline-flex min-h-11 items-center text-sm"
          >
            Forgot your password?
          </Link>
        )}
      </div>
    </form>
  );
}
