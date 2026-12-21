import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ORIGIN,
  PASSWORD,
  adminSettings,
  agent,
  app,
  captureEmails,
  prisma,
  registerPublisher,
  registerReader,
  resetDb,
} from "./helpers.js";

// PRD 4.1: separate login and register per role (Change 2).

let outbox: ReturnType<typeof captureEmails>;

beforeEach(async () => {
  vi.restoreAllMocks();
  await resetDb();
  outbox = captureEmails();
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

const login = (email: string, password: string, portal?: string) =>
  request(app).post("/api/auth/login").set("Origin", ORIGIN).send({ email, password, portal });

describe("register endpoints per role", () => {
  it("reader registration creates a reader and nothing else", async () => {
    const { res } = await registerReader();
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ role: "READER", organisation: null });
  });

  it("reader registration ignores organisation fields", async () => {
    const res = await request(app).post("/api/auth/register/reader").send({
      name: "Rita Reader",
      email: "rita@example.com",
      password: PASSWORD,
      organisationName: "Sneaky Org",
    });
    expect(res.status).toBe(201);
    expect(await prisma.organisation.count()).toBe(0);
  });

  it("publisher registration needs the organisation name", async () => {
    const res = await request(app).post("/api/auth/register/publisher").send({
      name: "Paul Publisher",
      email: "paul@example.com",
      password: PASSWORD,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.organisationName).toBeDefined();
  });

  it("publisher registration creates the organisation", async () => {
    const { res } = await registerPublisher();
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("PUBLISHER");
    expect(res.body.user.organisation.name).toBe("Kiwi Widgets Ltd");
  });

  it("the verification email links back with the account's portal", async () => {
    await registerPublisher();
    expect(outbox[0].text).toMatch(/verify-email\?token=[\w-]+&portal=publisher/);
    expect(outbox[0].text).toMatch(/Publisher login: http\S+\/publisher\/login/);
    await registerReader();
    expect(outbox[1].text).toMatch(/verify-email\?token=[\w-]+&portal=reader/);
    expect(outbox[1].text).toMatch(/Reader login: http\S+\/login/);
  });
});

describe("login portals", () => {
  beforeEach(async () => {
    await registerReader();
    await registerPublisher();
  });

  it("needs a portal", async () => {
    const res = await login("rita@example.com", PASSWORD);
    expect(res.status).toBe(400);
    expect(res.body.error.fields.portal).toBeDefined();
    const bad = await login("rita@example.com", PASSWORD, "superuser");
    expect(bad.status).toBe(400);
  });

  it("logs each role in through its own portal", async () => {
    expect((await login("rita@example.com", PASSWORD, "reader")).status).toBe(200);
    expect((await login("paul@example.com", PASSWORD, "publisher")).status).toBe(200);
    const admin = await login(adminSettings().email, adminSettings().password, "admin");
    expect(admin.status).toBe(200);
    expect(admin.body.user.role).toBe("ADMIN");
  });

  it("sends a publisher who uses Reader login to Publisher login, and sets no cookie", async () => {
    const res = await login("paul@example.com", PASSWORD, "reader");
    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({
      code: "WRONG_PORTAL",
      message: "This is a publisher account, please use Publisher login.",
      fields: { portal: "publisher" },
    });
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("sends a reader who uses Publisher login to Reader login", async () => {
    const res = await login("rita@example.com", PASSWORD, "publisher");
    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({
      code: "WRONG_PORTAL",
      message: "This is a reader account, please use Reader login.",
      fields: { portal: "reader" },
    });
  });

  it("says nothing about the portal until the password is right", async () => {
    const res = await login("paul@example.com", "wrong-password-123", "reader");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("WRONG_PASSWORD");
  });

  it("the admin portal gives the same generic error for any mismatch", async () => {
    const reader = await login("rita@example.com", PASSWORD, "admin");
    const publisher = await login("paul@example.com", PASSWORD, "admin");
    const wrong = await login(adminSettings().email, "wrong-password-123", "admin");
    const unknown = await login("nobody@example.com", PASSWORD, "admin");
    for (const res of [reader, publisher, wrong, unknown]) {
      expect(res.status).toBe(401);
      expect(res.body.error).toEqual({
        code: "INVALID_CREDENTIALS",
        message: "The email or password is incorrect",
      });
      expect(res.headers["set-cookie"]).toBeUndefined();
    }
  });

  it("reader and publisher portals never reveal the admin account", async () => {
    for (const portal of ["reader", "publisher"]) {
      const right = await login(adminSettings().email, adminSettings().password, portal);
      const wrong = await login(adminSettings().email, "wrong-password-123", portal);
      const unknown = await login("nobody@example.com", "wrong-password-123", portal);
      for (const res of [right, wrong]) {
        expect(res.status).toBe(401);
        // Exactly what an unregistered email gets.
        expect(res.body).toEqual(unknown.body);
        expect(res.body.error.code).toBe("NOT_REGISTERED");
        expect(res.headers["set-cookie"]).toBeUndefined();
      }
    }
  });

  it("the publisher portal points an unregistered visitor to publisher sign up", async () => {
    const res = await login("nobody@example.com", PASSWORD, "publisher");
    expect(res.body.error.message).toMatch(/create a publisher account/);
  });

  it("the reset email links back to the account's portal", async () => {
    await request(app)
      .post("/api/auth/forgot-password")
      .set("Origin", ORIGIN)
      .send({ email: "paul@example.com" });
    const email = outbox.at(-1)!;
    expect(email.text).toMatch(/reset-password\?token=[\w-]+&portal=publisher/);
    expect(email.text).toMatch(/Publisher login/);
  });

  it("a session from the right portal works as before", async () => {
    const a = agent();
    await a
      .post("/api/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: "paul@example.com", password: PASSWORD, portal: "publisher" });
    const me = await a.get("/api/auth/me");
    expect(me.body.user.role).toBe("PUBLISHER");
  });
});
