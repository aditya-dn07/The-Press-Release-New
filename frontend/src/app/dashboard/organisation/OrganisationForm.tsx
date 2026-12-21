"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Field, Input, Textarea } from "@/components/Field";
import { ImageUpload, type ImageValue } from "@/components/ImageUpload";
import { Notice } from "@/components/Notice";
import { useSession } from "@/components/SessionProvider";
import { apiSend } from "@/lib/api";
import { releaseLimits as L } from "@/lib/limits";
import type { Organisation } from "@/lib/types";
import { formValues, useApiForm } from "@/lib/useApiForm";

export function OrganisationForm({ organisation: org }: { organisation: Organisation }) {
  const router = useRouter();
  const { refresh } = useSession();
  const [saved, setSaved] = useState(false);
  const [logo, setLogo] = useState<ImageValue>(
    org.logoUrl ? { url: org.logoUrl, publicId: null } : null,
  );
  const { formRef, messageRef, submitting, errors, submit, clearField } = useApiForm();

  const text = (
    name: keyof Organisation,
    label: string,
    opts: {
      required?: boolean;
      hint?: string;
      type?: string;
      max?: number;
      autoComplete?: string;
    } = {},
  ) => (
    <Field label={label} required={opts.required} hint={opts.hint} error={errors.fields[name]}>
      {({ id, describedBy, invalid }) => (
        <Input
          id={id}
          name={name}
          type={opts.type ?? "text"}
          maxLength={opts.max}
          autoComplete={opts.autoComplete ?? "off"}
          defaultValue={(org[name] as string | null) ?? ""}
          aria-describedby={describedBy}
          invalid={invalid}
          onChange={() => {
            clearField(name);
            setSaved(false);
          }}
        />
      )}
    </Field>
  );

  return (
    <form
      method="post"
      ref={formRef}
      noValidate
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        const values = formValues(e.currentTarget);
        setSaved(false);
        void submit(async () => {
          await apiSend("PATCH", "/organisation", { ...values, logoUrl: logo?.url ?? null });
          setSaved(true);
          await refresh(); // the header and dashboard show the organisation name
          router.refresh();
        });
      }}
    >
      {errors.message && (
        <div ref={messageRef} tabIndex={-1}>
          <Notice tone="error" title={errors.message} />
        </div>
      )}

      <Card className="space-y-5 p-5 sm:p-6">
        <h2 className="text-xl sm:text-2xl">Your organisation</h2>
        {text("name", "Organisation name", {
          required: true,
          max: 120,
          autoComplete: "organization",
        })}
        {text("website", "Website", {
          hint: "For example example.co.nz",
          max: 200,
          autoComplete: "url",
        })}
        <Field
          label="Short description"
          hint={`Up to ${L.organisationDescription} characters.`}
          error={errors.fields.description}
        >
          {({ id, describedBy, invalid }) => (
            <Textarea
              id={id}
              name="description"
              rows={3}
              maxLength={L.organisationDescription}
              defaultValue={org.description ?? ""}
              aria-describedby={describedBy}
              invalid={invalid}
              onChange={() => clearField("description")}
            />
          )}
        </Field>
        <Field label="Logo" hint="Square or wide logos work best." error={errors.fields.logoUrl}>
          {({ id, describedBy }) => (
            <ImageUpload
              id={id}
              describedBy={describedBy}
              value={logo}
              previewAlt={`${org.name} logo`}
              chooseLabel="Choose logo"
              onChange={(value) => {
                setLogo(value);
                clearField("logoUrl");
                setSaved(false);
              }}
            />
          )}
        </Field>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl">Defaults for new releases</h2>
          <p className="text-sm text-muted">
            Copied into every new release, where you can change them.
          </p>
        </div>
        <Field
          label="Boilerplate (about the organisation)"
          hint={`Plain text, up to ${L.boilerplate} characters.`}
          error={errors.fields.boilerplate}
        >
          {({ id, describedBy, invalid }) => (
            <Textarea
              id={id}
              name="boilerplate"
              rows={4}
              maxLength={L.boilerplate}
              defaultValue={org.boilerplate ?? ""}
              aria-describedby={describedBy}
              invalid={invalid}
              onChange={() => clearField("boilerplate")}
            />
          )}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          {text("contactName", "Media contact name", { max: L.name })}
          {text("contactEmail", "Media contact email", { type: "email", max: 254 })}
          {text("contactPhone", "Media contact phone", { type: "tel", max: L.phone })}
        </div>
      </Card>

      <div aria-live="polite">
        {saved && <Notice tone="success" title="Organisation profile saved." />}
      </div>
      <Button type="submit" disabled={submitting} aria-busy={submitting}>
        {submitting ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
