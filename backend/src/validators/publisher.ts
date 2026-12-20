import { z } from "zod";
import { limits } from "../config/limits.js";

const R = limits.release;

/** Trimmed text with a maximum; an empty value is stored as null. */
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .transform((v) => v || null)
    .nullish()
    .transform((v) => v ?? null);

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(limits.email.max, "Email address is too long")
  .pipe(z.union([z.literal(""), z.email("Enter an email address like name@example.com")]))
  .transform((v) => v || null)
  .nullish()
  .transform((v) => v ?? null);

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .transform((v) => v || null)
  .nullish()
  .transform((v) => v ?? null);

/** Accepts "example.co.nz" as well as full URLs; stores https://… */
const website = z
  .string()
  .trim()
  .max(limits.website.max, "Website address is too long")
  .transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v))
  .pipe(
    z.union([
      z.literal(""),
      z.url({ protocol: /^https?$/, error: "Enter a website address like example.co.nz" }),
    ]),
  )
  .transform((v) => v || null)
  .nullish()
  .transform((v) => v ?? null);

export const organisationSchema = z.object({
  name: z
    .string({ error: "Enter the organisation name" })
    .trim()
    .min(limits.organisationName.min, "Enter the organisation name")
    .max(
      limits.organisationName.max,
      `Organisation name must be at most ${limits.organisationName.max} characters`,
    ),
  website,
  description: optionalText(limits.organisationDescription.max, "Description"),
  logoUrl: optionalUrl,
  boilerplate: optionalText(R.boilerplate.max, "Boilerplate"),
  contactName: optionalText(limits.name.max, "Contact name"),
  contactEmail: optionalEmail,
  contactPhone: optionalText(limits.phone.max, "Phone number"),
});

/**
 * A release as the editor sends it (create and update). Drafts may be incomplete, so minimum
 * lengths are checked only at submit (see release.service.ts). Industry and region are needed
 * from the first save because every release row links to both.
 */
export const releaseSchema = z
  .object({
    title: z
      .string()
      .trim()
      .max(R.title.max, `Title must be at most ${R.title.max} characters`)
      .default(""),
    summary: z
      .string()
      .trim()
      .max(R.summary.max, `Summary must be at most ${R.summary.max} characters`)
      .default(""),
    bodyJson: z.unknown().optional(),
    industryId: z.string({ error: "Choose an industry" }).min(1, "Choose an industry"),
    regionId: z.string({ error: "Choose a region" }).min(1, "Choose a region"),
    city: optionalText(R.city.max, "City or town"),
    byline: optionalText(R.byline.max, "Byline"),
    boilerplate: optionalText(R.boilerplate.max, "Boilerplate"),
    contactName: z
      .string()
      .trim()
      .max(limits.name.max, `Contact name must be at most ${limits.name.max} characters`)
      .default(""),
    contactEmail: z
      .string()
      .trim()
      .toLowerCase()
      .max(limits.email.max, "Email address is too long")
      .pipe(z.union([z.literal(""), z.email("Enter an email address like name@example.com")]))
      .default(""),
    contactPhone: optionalText(limits.phone.max, "Phone number"),
    coverImageUrl: optionalUrl,
    coverImagePublicId: optionalText(300, "Image id"),
    coverImageAlt: optionalText(limits.image.alt.max, "Cover image description"),
  })
  .superRefine((v, ctx) => {
    if (v.coverImageUrl && !v.coverImageAlt) {
      ctx.addIssue({
        code: "custom",
        path: ["coverImageAlt"],
        message: "Describe the cover image (alt text) for people who cannot see it",
      });
    }
  });

export type ReleaseInput = z.infer<typeof releaseSchema>;

export const statusFilterSchema = z.object({
  status: z.enum(["DRAFT", "PENDING", "PUBLISHED", "REJECTED", "WITHDRAWN"]).optional(),
});
