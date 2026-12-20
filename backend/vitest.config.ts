import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    globalSetup: ["test/global-setup.ts"],
    setupFiles: ["test/setup.ts"],
    // All test files share one database, so they run one at a time.
    fileParallelism: false,
    testTimeout: 90_000, // the dev database is a remote Neon branch; long tests make many round trips
    hookTimeout: 60_000,
  },
});
