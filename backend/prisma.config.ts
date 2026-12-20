import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Prisma CLI does not read .env by itself; Node's built-in loader does it without extra packages.
if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Read directly (not env()) so `prisma generate` works in CI/builds without a database URL.
    url: process.env.DATABASE_URL ?? "",
  },
});
