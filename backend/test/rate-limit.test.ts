import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { env, envSchema } from "../src/config/env.js";
import { rateLimitMessage } from "../src/middleware/rateLimit.js";
import { ORIGIN, app, prisma, resetDb } from "./helpers.js";

// Rate limits (TRD 7.4) are skipped in other tests; here they are switched on to check the
// response a form shows: 429, a message that says how long to wait, and Retry-After.

const savedEnv = env.NODE_ENV;
beforeAll(resetDb);
afterEach(() => {
  env.NODE_ENV = savedEnv;
});
afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe("rateLimitMessage", () => {
  it("says how long to wait in plain words", () => {
    expect(rateLimitMessage(20)).toBe("Too many attempts. Please wait a minute and try again.");
    expect(rateLimitMessage(60)).toBe("Too many attempts. Please wait 1 minute and try again.");
    expect(rateLimitMessage(14 * 60 + 5)).toBe(
      "Too many attempts. Please wait 15 minutes and try again.",
    );
    expect(rateLimitMessage(59 * 60)).toBe(
      "Too many attempts. Please wait 59 minutes and try again.",
    );
    expect(rateLimitMessage(59 * 60 + 30)).toBe(
      "Too many attempts. Please wait 1 hour and try again.",
    );
    expect(rateLimitMessage(90 * 60)).toBe("Too many attempts. Please wait 2 hours and try again.");
  });
});

describe("login limit", () => {
  it("allows 10 tries per email in 15 minutes, then answers 429 with the wait", async () => {
    env.NODE_ENV = "development";
    const email = `limit-${crypto.randomUUID().slice(0, 8)}@example.com`;
    const attempt = () =>
      request(app)
        .post("/api/auth/login")
        .set("Origin", ORIGIN)
        .send({ email, password: "wrong-password-123", portal: "reader" });
    for (let i = 0; i < 10; i++) expect((await attempt()).status).toBe(401);
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("RATE_LIMITED");
    expect(blocked.body.error.message).toMatch(
      /^Too many attempts\. Please wait (1[0-5]|[1-9]) minutes? and try again\.$/,
    );
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
  });
});

describe("LOGIN_LIMIT_PER_IP", () => {
  const issuesFor = (overrides: Record<string, string>) => {
    const result = envSchema.safeParse({ ...process.env, ...overrides });
    return result.success ? [] : result.error.issues.map((i) => i.path.join("."));
  };

  it("defaults to 10 and may be raised for local test runs", () => {
    expect(
      envSchema.parse({ ...process.env, LOGIN_LIMIT_PER_IP: undefined }).LOGIN_LIMIT_PER_IP,
    ).toBe(10);
    expect(issuesFor({ NODE_ENV: "development", LOGIN_LIMIT_PER_IP: "100" })).not.toContain(
      "LOGIN_LIMIT_PER_IP",
    );
  });

  it("cannot be raised above 10 in production", () => {
    const production = { NODE_ENV: "production", COOKIE_SECURE: "true" };
    expect(issuesFor({ ...production, LOGIN_LIMIT_PER_IP: "11" })).toContain("LOGIN_LIMIT_PER_IP");
    expect(issuesFor({ ...production, LOGIN_LIMIT_PER_IP: "10" })).not.toContain(
      "LOGIN_LIMIT_PER_IP",
    );
  });
});
