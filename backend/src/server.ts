import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { prisma } from "./db/prisma.js";
import { describeAdminSync, syncAdminAccount } from "./services/admin-account.js";

// The admin login comes from backend/.env: make the database match it before taking requests.
try {
  const result = await syncAdminAccount(prisma, {
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
  });
  console.log(describeAdminSync(result));
} catch (err) {
  console.error(
    [
      "",
      "The backend cannot start because the admin account could not be set up from backend/.env:",
      `  - ${err instanceof Error ? err.message : String(err)}`,
      "",
      "Check ADMIN_EMAIL, ADMIN_PASSWORD and DATABASE_URL in backend/.env, then start again.",
      "",
    ].join("\n"),
  );
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
}

const server = createApp().listen(env.PORT, () => {
  console.log(`Backend listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

function shutdown() {
  server.close(() => {
    prisma.$disconnect().finally(() => process.exit(0));
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
