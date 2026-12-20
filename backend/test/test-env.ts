import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

/**
 * Loads .env.test, then fills anything it does not set from .env (loadEnvFile never overrides a
 * variable that is already set). Refuses to continue unless the test database is clearly separate.
 */
export function loadTestEnv() {
  if (!existsSync(".env.test")) {
    throw new Error(
      "backend/.env.test is missing. Create it with DATABASE_URL for your Neon test branch.",
    );
  }
  const testVars = parseEnv(readFileSync(".env.test", "utf8"));
  const devVars = existsSync(".env") ? parseEnv(readFileSync(".env", "utf8")) : {};
  const url = testVars.DATABASE_URL ?? "";

  if (!url || /user:password@/.test(url)) {
    throw new Error(
      "backend/.env.test still has the placeholder DATABASE_URL. Set it to your Neon *test* branch URL.",
    );
  }
  // Sharing the dev database is allowed only with an explicit opt-in written in .env.test itself
  // (a variable set anywhere else, e.g. in the shell, does not count).
  const allowWipe = testVars.ALLOW_TEST_DB_WIPE === "true";
  if (devVars.DATABASE_URL && url === devVars.DATABASE_URL && !allowWipe) {
    throw new Error(
      "backend/.env.test uses the same DATABASE_URL as .env. Tests wipe their database, so use a separate test branch " +
        "(or, knowingly, set ALLOW_TEST_DB_WIPE=true in .env.test).",
    );
  }
  if (allowWipe && url === devVars.DATABASE_URL) {
    console.warn(
      "\n⚠ ALLOW_TEST_DB_WIPE=true: tests are running against the dev database from .env and will delete its users.\n",
    );
  }

  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = url;
  process.env.MAIL_TRANSPORT = "console";
  // Tests never call Cloudinary (uploads are mocked); a fixed account name keeps image URLs stable.
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.CLOUDINARY_API_KEY = "test-key";
  process.env.CLOUDINARY_API_SECRET = "test-secret";
  process.loadEnvFile(".env.test");
  if (existsSync(".env")) process.loadEnvFile(".env");
}
