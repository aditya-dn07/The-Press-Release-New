"use client";

import { useRef, useState } from "react";
import { ApiError } from "@/lib/api";

/** `code` is the API error code (for example NOT_REGISTERED or RATE_LIMITED), for links. */
type FormErrors = { message: string | null; fields: Record<string, string>; code?: string };

/**
 * Submit state for forms that post to the API: one request at a time, server errors mapped to
 * fields, and focus moved to the first invalid field (or the error message) after a failure.
 * Entered values are never cleared on error.
 */
export function useApiForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const messageRef = useRef<HTMLDivElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({ message: null, fields: {} });

  /**
   * Runs `action`. On failure, focus goes to the first invalid field, or to the message when
   * `focus: "message"` (used where the message itself lists the problems).
   */
  async function submit(
    action: () => Promise<void>,
    options: { focus?: "field" | "message" } = {},
  ) {
    if (submitting) return;
    setSubmitting(true);
    setErrors({ message: null, fields: {} });
    try {
      await action();
    } catch (err) {
      const apiError =
        err instanceof ApiError
          ? err
          : new ApiError(0, "UNKNOWN", "Something went wrong. Please try again.");
      const fields = apiError.fields ?? {};
      const hasFields = Object.keys(fields).length > 0;
      setErrors({
        code: apiError.code,
        message:
          hasFields && apiError.code === "VALIDATION_ERROR" && options.focus !== "message"
            ? "Please correct the highlighted fields."
            : apiError.message,
        fields,
      });
      // Wait for the error text to render, then move focus to it.
      requestAnimationFrame(() => {
        const firstField = options.focus === "message" ? undefined : Object.keys(fields)[0];
        const el = firstField
          ? formRef.current?.querySelector<HTMLElement>(
              `[name="${firstField}"], [data-field="${firstField}"]`,
            )
          : null;
        (el ?? messageRef.current)?.focus();
      });
    } finally {
      setSubmitting(false);
    }
  }

  const clearField = (name: string) =>
    setErrors((e) => {
      if (!e.fields[name]) return e;
      const fields = { ...e.fields };
      delete fields[name];
      return { ...e, fields };
    });

  return { formRef, messageRef, submitting, errors, setErrors, submit, clearField };
}

/** Reads a form's text fields as a plain object. */
export function formValues(form: HTMLFormElement): Record<string, string> {
  const data: Record<string, string> = {};
  new FormData(form).forEach((value, key) => {
    if (typeof value === "string") data[key] = value;
  });
  return data;
}
