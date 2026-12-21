"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Field, Input, Select, Textarea } from "@/components/Field";
import { ImageUpload, type ImageValue } from "@/components/ImageUpload";
import { Notice } from "@/components/Notice";
import { RichTextEditor } from "@/components/RichTextEditor";
import { apiSend } from "@/lib/api";
import { releaseLimits as L } from "@/lib/limits";
import { formValues, useApiForm } from "@/lib/useApiForm";
import type { Release, RichTextDoc, Taxonomy } from "@/lib/types";
import { editReleaseHref } from "@/lib/urls";

export type ReleaseDefaults = {
  boilerplate: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
};

/** Field ids are fixed so the "not ready to submit" list can link to each field. */
const fieldId = (name: string) => `release-${name}`;

const fieldLabels: Record<string, string> = {
  title: "Title",
  summary: "Summary",
  bodyJson: "Body",
  industryId: "Industry",
  regionId: "Region",
  city: "City or town",
  byline: "Byline",
  coverImageAlt: "Cover image description",
  coverImageUrl: "Cover image",
  contactName: "Media contact name",
  contactEmail: "Media contact email",
  contactPhone: "Media contact phone",
  boilerplate: "About the organisation",
  declaration: "Declaration",
};

const EMPTY_DOC: RichTextDoc = { type: "doc", content: [{ type: "paragraph" }] };

export function ReleaseForm({
  release,
  taxonomy,
  defaults,
  canSubmit,
  cannotSubmitReason,
}: {
  release: Release | null;
  taxonomy: Taxonomy;
  defaults: ReleaseDefaults;
  canSubmit: boolean;
  cannotSubmitReason: string | null;
}) {
  const router = useRouter();
  const { formRef, messageRef, submitting, errors, submit, clearField } = useApiForm();
  const [action, setAction] = useState<"save" | "submit" | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [releaseId, setReleaseId] = useState(release?.id ?? null);
  const body = useRef<RichTextDoc>(release?.bodyJson ?? EMPTY_DOC);
  const [cover, setCover] = useState<ImageValue>(
    release?.coverImageUrl
      ? { url: release.coverImageUrl, publicId: release.coverImagePublicId }
      : null,
  );
  const [titleLength, setTitleLength] = useState(release?.title.length ?? 0);
  const [summaryLength, setSummaryLength] = useState(release?.summary.length ?? 0);
  const [submitFailed, setSubmitFailed] = useState(false);

  /** Creates or updates the release from the form; returns its id. */
  async function save(form: HTMLFormElement): Promise<string> {
    const values = formValues(form);
    delete values.declaration;
    const payload = {
      ...values,
      bodyJson: body.current,
      coverImageUrl: cover?.url ?? null,
      coverImagePublicId: cover?.publicId ?? null,
      coverImageAlt: cover ? values.coverImageAlt : null,
    };
    if (releaseId) {
      await apiSend("PATCH", `/releases/${releaseId}`, payload);
      return releaseId;
    }
    const { release: created } = await apiSend<{ release: Release }>("POST", "/releases", payload);
    setReleaseId(created.id);
    // Later saves update this draft; the address now points at it too.
    window.history.replaceState(null, "", editReleaseHref(created.ref));
    return created.id;
  }

  function onSaveDraft(form: HTMLFormElement) {
    setAction("save");
    setSavedAt(null);
    setSubmitFailed(false);
    void submit(async () => {
      await save(form);
      setSavedAt(new Date());
    });
  }

  function onSubmitForReview(form: HTMLFormElement) {
    setAction("submit");
    setSavedAt(null);
    setSubmitFailed(false);
    const declaration = (form.elements.namedItem("declaration") as HTMLInputElement).checked;
    void submit(
      async () => {
        const id = await save(form);
        try {
          await apiSend("POST", `/releases/${id}/submit`, { declaration });
        } catch (err) {
          setSubmitFailed(true);
          throw err;
        }
        router.push("/dashboard?submitted=1");
        router.refresh();
      },
      { focus: "message" },
    );
  }

  const fieldError = (name: string) => errors.fields[name];
  const missing = Object.entries(errors.fields);
  const busy = (which: "save" | "submit") => submitting && action === which;

  return (
    <form
      method="post"
      ref={formRef}
      noValidate
      className="space-y-8"
      onSubmit={(e) => {
        e.preventDefault();
        onSaveDraft(e.currentTarget);
      }}
    >
      <div aria-live="polite">
        {savedAt && (
          <Notice
            tone="success"
            title={`Draft saved at ${savedAt.toLocaleTimeString("en-NZ", { hour: "numeric", minute: "2-digit" })}.`}
          />
        )}
      </div>
      {errors.message && (
        <div ref={messageRef} tabIndex={-1}>
          <Notice tone="error" title={errors.message}>
            {missing.length > 0 && (
              <>
                {submitFailed && <p>Fix these and submit again. Your changes have been saved.</p>}
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {missing.map(([name, message]) => (
                    <li key={name}>
                      <a
                        href={`#${fieldId(name)}`}
                        onClick={(e) => {
                          const el = document.getElementById(fieldId(name));
                          if (el) {
                            e.preventDefault();
                            el.focus();
                            el.scrollIntoView({ block: "center" });
                          }
                        }}
                      >
                        {message.startsWith(fieldLabels[name] ?? "\u0000")
                          ? message
                          : `${fieldLabels[name] ?? name}: ${message}`}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Notice>
        </div>
      )}

      <Section title="The release">
        <Field
          id={fieldId("title")}
          label="Title"
          required
          hint={`${L.title.min} to ${L.title.max} characters.`}
          aside={`${titleLength} / ${L.title.max}`}
          error={fieldError("title")}
        >
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              name="title"
              defaultValue={release?.title}
              maxLength={L.title.max}
              aria-describedby={describedBy}
              invalid={invalid}
              onChange={(e) => {
                setTitleLength(e.target.value.length);
                clearField("title");
              }}
            />
          )}
        </Field>
        <Field
          id={fieldId("summary")}
          label="Summary"
          required
          hint={`${L.summary.min} to ${L.summary.max} characters of plain text. Shown on cards and in search results.`}
          aside={`${summaryLength} / ${L.summary.max}`}
          error={fieldError("summary")}
        >
          {({ id, describedBy, invalid }) => (
            <Textarea
              id={id}
              name="summary"
              rows={3}
              defaultValue={release?.summary}
              maxLength={L.summary.max}
              aria-describedby={describedBy}
              invalid={invalid}
              onChange={(e) => {
                setSummaryLength(e.target.value.length);
                clearField("summary");
              }}
            />
          )}
        </Field>
        <Field
          id={fieldId("bodyJson")}
          label="Body"
          required
          hint="Use headings, lists, quotes, links and images. Pasted formatting outside this set is removed."
          error={fieldError("bodyJson")}
        >
          {({ id, labelId, describedBy, invalid }) => (
            <RichTextEditor
              id={id}
              labelId={labelId}
              describedBy={describedBy}
              invalid={invalid}
              initialContent={body.current}
              onChange={(doc) => {
                body.current = doc;
                clearField("bodyJson");
              }}
            />
          )}
        </Field>
      </Section>

      <Section title="Details">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            id={fieldId("industryId")}
            label="Industry"
            required
            error={fieldError("industryId")}
          >
            {({ id, describedBy, invalid }) => (
              <Select
                id={id}
                name="industryId"
                defaultValue={release?.industryId ?? ""}
                aria-describedby={describedBy}
                invalid={invalid}
                onChange={() => clearField("industryId")}
              >
                <option value="">Choose an industry</option>
                {taxonomy.industries.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field id={fieldId("regionId")} label="Region" required error={fieldError("regionId")}>
            {({ id, describedBy, invalid }) => (
              <Select
                id={id}
                name="regionId"
                defaultValue={release?.regionId ?? ""}
                aria-describedby={describedBy}
                invalid={invalid}
                onChange={() => clearField("regionId")}
              >
                <option value="">Choose a region</option>
                {taxonomy.regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <TextField
            name="city"
            label="City or town"
            max={L.city}
            value={release?.city}
            error={fieldError("city")}
            onEdit={clearField}
          />
          <TextField
            name="byline"
            label="Byline"
            hint="For example “By Jane Smith, Communications Lead”."
            max={L.byline}
            value={release?.byline}
            error={fieldError("byline")}
            onEdit={clearField}
          />
        </div>
      </Section>

      <Section title="Cover image" intro="Optional. Shown at the top of the release and on cards.">
        <Field
          id={fieldId("coverImageUrl")}
          label="Cover image"
          error={fieldError("coverImageUrl")}
        >
          {({ id, describedBy }) => (
            <ImageUpload
              id={id}
              describedBy={describedBy}
              value={cover}
              previewAlt="Cover image preview"
              chooseLabel="Choose cover image"
              onChange={(value) => {
                setCover(value);
                clearField("coverImageUrl");
              }}
            />
          )}
        </Field>
        {cover && (
          <TextField
            name="coverImageAlt"
            label="Cover image description (alt text)"
            required
            hint="Describe what the image shows for people who cannot see it."
            max={L.imageAlt}
            value={release?.coverImageAlt}
            error={fieldError("coverImageAlt")}
            onEdit={clearField}
          />
        )}
      </Section>

      <Section title="Media contact" intro="Pre-filled from your organisation profile.">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="contactName"
            label="Name"
            required
            max={L.name}
            value={release?.contactName ?? defaults.contactName}
            error={fieldError("contactName")}
            onEdit={clearField}
            autoComplete="off"
          />
          <TextField
            name="contactEmail"
            label="Email"
            type="email"
            required
            max={254}
            value={release?.contactEmail ?? defaults.contactEmail}
            error={fieldError("contactEmail")}
            onEdit={clearField}
            autoComplete="off"
          />
          <TextField
            name="contactPhone"
            label="Phone"
            type="tel"
            max={L.phone}
            value={release?.contactPhone ?? defaults.contactPhone}
            error={fieldError("contactPhone")}
            onEdit={clearField}
            autoComplete="off"
          />
        </div>
      </Section>

      <Section
        title="About the organisation"
        intro="The boilerplate paragraph printed at the end of the release."
      >
        <Field
          id={fieldId("boilerplate")}
          label="Boilerplate"
          hint={`Plain text, up to ${L.boilerplate} characters.`}
          error={fieldError("boilerplate")}
        >
          {({ id, describedBy, invalid }) => (
            <Textarea
              id={id}
              name="boilerplate"
              rows={4}
              maxLength={L.boilerplate}
              defaultValue={release?.boilerplate ?? defaults.boilerplate}
              aria-describedby={describedBy}
              invalid={invalid}
              onChange={() => clearField("boilerplate")}
            />
          )}
        </Field>
      </Section>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="secondary" disabled={submitting} aria-busy={busy("save")}>
          {busy("save") ? "Saving…" : "Save draft"}
        </Button>
        <span className="text-sm text-muted">Drafts are only visible to you.</span>
      </div>

      <Section title="Submit for review">
        <p className="text-sm text-charcoal">
          Our team checks every release before it is published. You cannot change it while it is
          waiting for review.
        </p>
        {!canSubmit && cannotSubmitReason && (
          <div id="submit-blocked">
            <Notice tone="info" title="You cannot submit yet">
              {cannotSubmitReason}
            </Notice>
          </div>
        )}
        <div className="space-y-1.5">
          <label className="flex min-h-11 items-start gap-3">
            <input
              type="checkbox"
              id={fieldId("declaration")}
              name="declaration"
              className="mt-1 size-5 shrink-0 accent-navy"
              aria-invalid={fieldError("declaration") ? true : undefined}
              aria-describedby={fieldError("declaration") ? "declaration-error" : undefined}
              onChange={() => clearField("declaration")}
            />
            <span>I am authorised to publish this release and the information is accurate.</span>
          </label>
          {fieldError("declaration") && (
            <p id="declaration-error" className="text-sm font-medium text-danger">
              {fieldError("declaration")}
            </p>
          )}
        </div>
        <Button
          variant="primary"
          disabled={submitting || !canSubmit}
          aria-busy={busy("submit")}
          aria-describedby={!canSubmit ? "submit-blocked" : undefined}
          onClick={() => formRef.current && onSubmitForReview(formRef.current)}
        >
          {busy("submit") ? "Submitting…" : "Submit for review"}
        </Button>
      </Section>
    </form>
  );
}

function Section({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div className="space-y-1">
        <h2 className="text-xl sm:text-2xl">{title}</h2>
        {intro && <p className="text-sm text-muted">{intro}</p>}
      </div>
      {children}
    </Card>
  );
}

function TextField({
  name,
  label,
  hint,
  max,
  value,
  error,
  required,
  type = "text",
  autoComplete,
  onEdit,
}: {
  name: string;
  label: string;
  hint?: string;
  max: number;
  value?: string | null;
  error?: string;
  required?: boolean;
  type?: string;
  autoComplete?: string;
  onEdit: (name: string) => void;
}) {
  return (
    <Field id={fieldId(name)} label={label} hint={hint} required={required} error={error}>
      {({ id, describedBy, invalid }) => (
        <Input
          id={id}
          name={name}
          type={type}
          defaultValue={value ?? ""}
          maxLength={max}
          autoComplete={autoComplete}
          aria-describedby={describedBy}
          invalid={invalid}
          onChange={() => onEdit(name)}
        />
      )}
    </Field>
  );
}
