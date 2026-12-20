import { afterAll, beforeAll } from "vitest";
import { loadTestEnv } from "./test-env.js";

// Runs in each test worker before the test file imports the app.
loadTestEnv();

// A sleeping Neon compute can take longer than a transaction's start-up wait to answer, which
// made the first test of a file fail. Wake the database before any test runs.
beforeAll(async () => {
  const { prisma } = await import("../src/db/prisma.js");
  for (let attempt = 1; ; attempt++) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return;
    } catch (err) {
      if (attempt === 5) throw err;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}, 60_000);

// Tests wipe users. Whatever the last test left, finish with the .env admin in place, so the admin
// can log in after a test run without re-seeding (PRD 3).
afterAll(async () => {
  const { prisma } = await import("../src/db/prisma.js");
  const { syncAdminAccount } = await import("../src/services/admin-account.js");
  await syncAdminAccount(prisma, {
    email: process.env.ADMIN_EMAIL ?? "",
    password: process.env.ADMIN_PASSWORD ?? "",
  });
}, 60_000);
