import { z } from "zod";
import { limits } from "../config/limits.js";

const email = z
  .string({ error: "Enter your email address" })
  .trim()
  .toLowerCase()
  .max(limits.email.max, "Email address is too long")
  .pipe(z.email("Enter an email address like name@example.com"));

const password = z
  .string({ error: "Enter a password" })
  .min(limits.password.min, `Password must be at least ${limits.password.min} characters`)
  .max(limits.password.max, `Password must be at most ${limits.password.max} characters`);

const name = z
  .string({ error: "Enter your name" })
  .trim()
  .min(1, "Enter your name")
  .max(limits.name.max, `Name must be at most ${limits.name.max} characters`);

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
  .optional();

export const registerSchema = z.discriminatedUnion(
  "role",
  [
    z.object({ role: z.literal("READER"), name, email, password }),
    z.object({
      role: z.literal("PUBLISHER"),
      name,
      email,
      password,
      organisationName: z
        .string({ error: "Enter your organisation's name" })
        .trim()
        .min(limits.organisationName.min, "Enter your organisation's name")
        .max(limits.organisationName.max, "Organisation name is too long"),
      organisationWebsite: website,
    }),
  ],
  { error: "Choose whether you are a reader or a publisher" },
);

export const loginSchema = z.object({
  email,
  password: z
    .string({ error: "Enter your password" })
    .min(1, "Enter your password")
    .max(limits.password.max),
});

export const tokenSchema = z.object({
  token: z.string({ error: "The link is missing its token" }).min(10).max(200),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  token: tokenSchema.shape.token,
  password,
});

export const updateMeSchema = z.object({ name });

export const changePasswordSchema = z.object({
  currentPassword: z
    .string({ error: "Enter your current password" })
    .min(1, "Enter your current password")
    .max(limits.password.max),
  newPassword: password,
});
