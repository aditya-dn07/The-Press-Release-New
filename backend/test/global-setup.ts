import { execSync } from "node:child_process";
import { loadTestEnv } from "./test-env.js";

// Runs once before all tests: applies migrations to the test database. A sleeping Neon compute
// can refuse the first connection (P1001), so retry a few times before giving up.
export default function setup() {
  loadTestEnv();
  const attempts = 4;
  for (let i = 1; i <= attempts; i++) {
    try {
      execSync("npx prisma migrate deploy", { stdio: "inherit", env: process.env });
      return;
    } catch (err) {
      if (i === attempts) throw err;
      console.warn(`Database not reachable yet (attempt ${i} of ${attempts}); retrying in 5 s…`);
      execSync(`node -e "setTimeout(() => {}, 5000)"`);
    }
  }
}
