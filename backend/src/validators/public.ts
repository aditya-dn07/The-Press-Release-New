import { z } from "zod";

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-31")
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), "Not a real date");

const slug = z
  .string()
  .trim()
  .max(100)
  .regex(/^[a-z0-9-]*$/, "Not a valid filter")
  .optional()
  .transform((v) => v || undefined);

/** GET /public/releases (TRD 11). Empty values mean "no filter". */
export const releaseQuerySchema = z
  .object({
    q: z.string().trim().max(200, "Search text is too long").optional(),
    industry: slug,
    region: slug,
    from: z
      .union([z.literal(""), day])
      .optional()
      .transform((v) => v || undefined),
    to: z
      .union([z.literal(""), day])
      .optional()
      .transform((v) => v || undefined),
    sort: z.enum(["newest", "oldest"]).catch("newest"),
    page: z.coerce.number().int().min(1).max(10_000).catch(1),
    pageSize: z.coerce
      .number()
      .int()
      .min(1)
      .catch(12)
      .transform((n) => Math.min(n, 50)),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    path: ["to"],
    message: "The end date is before the start date",
  });

export const contactSchema = z.object({
  name: z
    .string({ error: "Enter your name" })
    .trim()
    .min(1, "Enter your name")
    .max(100, "Name must be at most 100 characters"),
  email: z
    .string({ error: "Enter your email address" })
    .trim()
    .toLowerCase()
    .max(254, "Email address is too long")
    .pipe(z.email("Enter an email address like name@example.com")),
  subject: z
    .string({ error: "Enter a subject" })
    .trim()
    .min(3, "Enter a subject")
    .max(150, "Subject must be at most 150 characters"),
  message: z
    .string({ error: "Write your message" })
    .trim()
    .min(10, "Your message must be at least 10 characters")
    .max(5000, "Your message must be at most 5,000 characters"),
  // Honeypot (FR-15): hidden from people; bots fill it in. Not an error, just ignored.
  website: z.string().optional(),
});
