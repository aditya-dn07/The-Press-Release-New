import { existsSync } from "node:fs";
import { z } from "zod";
import { adminSettingsProblems } from "../services/admin-account.js";

// Load backend/.env if present (Node's built-in loader; hosting providers set real env vars instead).
if (existsSync(".env")) process.loadEnvFile(".env");

const PLACEHOLDER = /change_me|user:password@/i;

const notPlaceholder = (name: string) =>
  z
    .string()
    .min(1, `${name} is required`)
    .refine((v) => !PLACEHOLDER.test(v), `${name} still has the example placeholder value`);

const boolString = z.enum(["true", "false"]).transform((v) => v === "true");

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    FRONTEND_URL: z.url("FRONTEND_URL must be a full URL, e.g. http://localhost:3000"),
    DATABASE_URL: notPlaceholder("DATABASE_URL").refine(
      (v) => v.startsWith("postgresql://") || v.startsWith("postgres://"),
      "DATABASE_URL must start with postgresql://",
    ),
    JWT_SECRET: notPlaceholder("JWT_SECRET").refine(
      (v) => v.length >= 32,
      "JWT_SECRET must be at least 32 characters",
    ),
    COOKIE_SECURE: boolString.default(false),
    // Login attempts per IP per 15 minutes (TRD 7.4). Raised only for local end-to-end runs.
    LOGIN_LIMIT_PER_IP: z.coerce.number().int().min(1).max(1000).default(10),

    MAIL_TRANSPORT: z.enum(["console", "brevo"]).default("console"),
    BREVO_API_KEY: z.string().optional(),
    MAIL_FROM_EMAIL: z.string().optional(),
    MAIL_FROM_NAME: z.string().optional(),
    CONTACT_RECIPIENT: z.email("CONTACT_RECIPIENT must be an email address"),

    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),

    // The single admin login (PRD 3, TRD 7.5): synced into the database on every start.
    ADMIN_EMAIL: z.string().default(""),
    ADMIN_PASSWORD: z.string().default(""),

    SHOW_DEMO_CONTENT: boolString.default(false),
  })
  .superRefine((env, ctx) => {
    for (const message of adminSettingsProblems({
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
    })) {
      ctx.addIssue({ code: "custom", path: [message.split(" ")[0]], message });
    }
    if (env.MAIL_TRANSPORT === "brevo") {
      const required = ["BREVO_API_KEY", "MAIL_FROM_EMAIL", "MAIL_FROM_NAME"] as const;
      for (const key of required) {
        if (!env[key]) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `${key} is required when MAIL_TRANSPORT=brevo`,
          });
        }
      }
      if (env.MAIL_FROM_EMAIL && !z.email().safeParse(env.MAIL_FROM_EMAIL).success) {
        ctx.addIssue({
          code: "custom",
          path: ["MAIL_FROM_EMAIL"],
          message: "MAIL_FROM_EMAIL must be an email address (a verified sender in Brevo)",
        });
      }
    }
    if (env.NODE_ENV === "production" && env.LOGIN_LIMIT_PER_IP > 10) {
      ctx.addIssue({
        code: "custom",
        path: ["LOGIN_LIMIT_PER_IP"],
        message: "LOGIN_LIMIT_PER_IP above 10 is for local testing only, not production",
      });
    }
    if (env.NODE_ENV === "production" && !env.COOKIE_SECURE) {
      ctx.addIssue({
        code: "custom",
        path: ["COOKIE_SECURE"],
        message: "COOKIE_SECURE must be true in production",
      });
    }
  });

function loadEnv() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.join(".") || "env"}: ${i.message}`);
    console.error(
      [
        "",
        "The backend cannot start because some environment variables are missing or invalid:",
        ...lines,
        "",
        "Fix them in backend/.env locally (copy backend/.env.example if it does not exist), or in your host's environment settings (on Render: the service's Environment tab), then start again.",
        "",
      ].join("\n"),
    );
    process.exit(1);
  }
  return result.data;
}

export const env = loadEnv();
export type Env = typeof env;
