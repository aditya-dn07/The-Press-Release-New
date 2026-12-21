import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ORIGIN,
  PASSWORD,
  agent,
  app,
  captureEmails,
  prisma,
  registerPublisher,
  registerReader,
  resetDb,
  tokenFrom,
} from "./helpers.js";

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

describe("register (FR-01, FR-03)", () => {
  it("creates a reader, logs them in and sends a verification email", async () => {
    const { agent: a, res } = await registerReader();
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      email: "rita@example.com",
      role: "READER",
      emailVerified: false,
      organisation: null,
    });
    expect(res.body.verificationEmailSent).toBe(true);
    expect(res.body.user.passwordHash).toBeUndefined();

    const cookie = res.headers["set-cookie"]?.[0] ?? "";
    expect(cookie).toMatch(/^tpr_session=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Path=\//);

    const me = await a.get("/api/auth/me");
    expect(me.body.user.email).toBe("rita@example.com");

    expect(outbox).toHaveLength(1);
    expect(outbox[0].to.email).toBe("rita@example.com");
    expect(outbox[0].subject).toMatch(/confirm/i);
  });

  it("creates a publisher with a PENDING organisation and normalises the website", async () => {
    const { res } = await registerPublisher();
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("PUBLISHER");
    expect(res.body.user.organisation).toMatchObject({
      name: "Kiwi Widgets Ltd",
      slug: "kiwi-widgets-ltd",
      status: "PENDING",
    });
    const org = await prisma.organisation.findFirstOrThrow();
    expect(org.website).toBe("https://kiwiwidgets.co.nz");
  });

  it("gives a second organisation with the same name a different slug", async () => {
    await registerPublisher(agent(), "one@example.com");
    const { res } = await registerPublisher(agent(), "two@example.com");
    expect(res.body.user.organisation.slug).toBe("kiwi-widgets-ltd-2");
  });

  it("stores the email lowercase and rejects a duplicate in any case", async () => {
    await registerReader(agent(), { email: "Rita@Example.com" });
    const user = await prisma.user.findFirstOrThrow({ where: { role: { not: "ADMIN" } } });
    expect(user.email).toBe("rita@example.com");

    const { res } = await registerReader(agent(), { email: "RITA@example.com" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
    expect(res.body.error.fields.email).toBeDefined();
  });

  it("validates fields with per-field messages", async () => {
    const res = await request(app).post("/api/auth/register/publisher").send({
      name: "",
      email: "not-an-email",
      password: "short",
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(res.body.error.fields).sort()).toEqual(
      ["email", "name", "organisationName", "password"].sort(),
    );
  });

  it("never lets anyone register as an admin", async () => {
    // The old combined endpoint is gone, and a role in the body is ignored.
    const old = await request(app).post("/api/auth/register").send({
      role: "ADMIN",
      name: "Mallory",
      email: "mallory@example.com",
      password: PASSWORD,
    });
    expect(old.status).toBe(404);
    const admin = await request(app).post("/api/auth/register/admin").send({
      name: "Mallory",
      email: "mallory@example.com",
      password: PASSWORD,
    });
    expect(admin.status).toBe(404);
    const res = await request(app).post("/api/auth/register/reader").send({
      role: "ADMIN",
      name: "Mallory",
      email: "mallory@example.com",
      password: PASSWORD,
    });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("READER");
    expect(await prisma.user.count({ where: { role: "ADMIN" } })).toBe(1);
  });

  it("hashes the password with bcrypt cost 12", async () => {
    await registerReader();
    const user = await prisma.user.findFirstOrThrow({ where: { role: { not: "ADMIN" } } });
    expect(user.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(user.passwordHash).not.toContain(PASSWORD);
  });

  it("still registers when the verification email fails, and says so", async () => {
    vi.restoreAllMocks();
    const { emailTransport } = await import("../src/services/email.service.js");
    vi.spyOn(emailTransport, "send").mockRejectedValue(new Error("provider down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { res } = await registerReader();
    expect(res.status).toBe(201);
    expect(res.body.verificationEmailSent).toBe(false);
  });
});

describe("login and logout (FR-02)", () => {
  beforeEach(async () => {
    await registerReader();
  });

  it("logs in with the right password, in any email case", async () => {
    const a = agent();
    const res = await a
      .post("/api/auth/login")
      .send({ email: " RITA@example.com ", password: PASSWORD, portal: "reader" });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe("rita@example.com");
    expect((await a.get("/api/auth/me")).body.user).not.toBeNull();
  });

  it("says when the email is not registered, and when the password is wrong", async () => {
    const wrong = await request(app)
      .post("/api/auth/login")
      .send({ email: "rita@example.com", password: "wrong-password-123", portal: "reader" });
    const unknown = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "wrong-password-123", portal: "reader" });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error).toEqual({
      code: "WRONG_PASSWORD",
      message: "The password is incorrect. Try again, or reset it with Forgot your password.",
      fields: { password: "This password is incorrect." },
    });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error).toEqual({
      code: "NOT_REGISTERED",
      message:
        "You are not registered yet. Check the email address, or create a free reader account.",
      fields: { email: "No account uses this email address." },
    });
    expect(wrong.headers["set-cookie"]).toBeUndefined();
    expect(unknown.headers["set-cookie"]).toBeUndefined();
  });

  it("logs out by clearing the cookie", async () => {
    const a = agent();
    await a
      .post("/api/auth/login")
      .send({ email: "rita@example.com", password: PASSWORD, portal: "reader" });
    const out = await a.post("/api/auth/logout");
    expect(out.status).toBe(204);
    expect(out.headers["set-cookie"]?.[0]).toMatch(/tpr_session=;/);
    expect((await a.get("/api/auth/me")).body.user).toBeNull();
  });

  it("treats a tampered or unknown session token as logged out", async () => {
    const res = await request(app).get("/api/auth/me").set("Cookie", "tpr_session=not-a-real-jwt");
    expect(res.body.user).toBeNull();
    expect(res.headers["set-cookie"]?.[0]).toMatch(/tpr_session=;/);
  });

  it("logs the session out when the user no longer exists", async () => {
    const a = agent();
    await a
      .post("/api/auth/login")
      .send({ email: "rita@example.com", password: PASSWORD, portal: "reader" });
    await prisma.user.deleteMany();
    expect((await a.get("/api/auth/me")).body.user).toBeNull();
  });
});

describe("email verification (FR-03)", () => {
  it("verifies with the emailed link, once only", async () => {
    const { agent: a } = await registerReader();
    const token = tokenFrom(outbox[0]);

    const ok = await request(app).post("/api/auth/verify-email").send({ token });
    expect(ok.status).toBe(200);
    expect(ok.body.user.emailVerified).toBe(true);
    expect((await a.get("/api/auth/me")).body.user.emailVerified).toBe(true);

    const again = await request(app).post("/api/auth/verify-email").send({ token });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe("INVALID_TOKEN");
  });

  it("rejects an expired link", async () => {
    await registerReader();
    const token = tokenFrom(outbox[0]);
    await prisma.emailToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const res = await request(app).post("/api/auth/verify-email").send({ token });
    expect(res.status).toBe(400);
  });

  it("does not accept a password-reset token as a verification token", async () => {
    await registerReader();
    outbox.length = 0;
    await request(app).post("/api/auth/forgot-password").send({ email: "rita@example.com" });
    const resetToken = tokenFrom(outbox[0]);
    const res = await request(app).post("/api/auth/verify-email").send({ token: resetToken });
    expect(res.status).toBe(400);
  });

  it("resends the link to a logged-in, unverified user", async () => {
    const { agent: a } = await registerReader();
    const res = await a.post("/api/auth/resend-verification");
    expect(res.status).toBe(200);
    expect(outbox).toHaveLength(2);
    expect(tokenFrom(outbox[1])).not.toBe(tokenFrom(outbox[0]));
  });

  it("requires login to resend", async () => {
    const res = await request(app).post("/api/auth/resend-verification");
    expect(res.status).toBe(401);
  });

  it("stores only a hash of the token", async () => {
    await registerReader();
    const token = tokenFrom(outbox[0]);
    const row = await prisma.emailToken.findFirstOrThrow();
    expect(row.tokenHash).not.toBe(token);
    expect(row.tokenHash).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("forgot and reset password (FR-04)", () => {
  beforeEach(async () => {
    await registerReader();
    outbox.length = 0;
  });

  it("returns the same response for known and unknown emails", async () => {
    const known = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "rita@example.com" });
    const unknown = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "nobody@example.com" });
    expect(known.status).toBe(200);
    expect(known.body).toEqual(unknown.body);
    expect(outbox).toHaveLength(1);
  });

  it("resets the password with the link, once only, and invalidates other reset links", async () => {
    await request(app).post("/api/auth/forgot-password").send({ email: "rita@example.com" });
    await request(app).post("/api/auth/forgot-password").send({ email: "rita@example.com" });
    const [first, second] = outbox.map(tokenFrom);

    const newPassword = "a-brand-new-password";
    const res = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: second, password: newPassword });
    expect(res.status).toBe(200);

    const reuse = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: second, password: newPassword });
    expect(reuse.status).toBe(400);
    const older = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: first, password: newPassword });
    expect(older.status).toBe(400);

    const oldLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "rita@example.com", password: PASSWORD, portal: "reader" });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "rita@example.com", password: newPassword, portal: "reader" });
    expect(newLogin.status).toBe(200);
  });

  it("rejects an expired reset link (1 hour)", async () => {
    await request(app).post("/api/auth/forgot-password").send({ email: "rita@example.com" });
    const row = await prisma.emailToken.findFirstOrThrow({ where: { type: "RESET_PASSWORD" } });
    expect(row.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(60 * 60 * 1000);
    await prisma.emailToken.update({
      where: { id: row.id },
      data: { expiresAt: new Date(Date.now() - 1) },
    });
    const res = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: tokenFrom(outbox[0]), password: "a-brand-new-password" });
    expect(res.status).toBe(400);
  });

  it("enforces the password rules on reset (FR-05)", async () => {
    await request(app).post("/api/auth/forgot-password").send({ email: "rita@example.com" });
    const res = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: tokenFrom(outbox[0]), password: "short" });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.password).toMatch(/at least 10/);
  });
});

describe("profile and password (FR-06)", () => {
  it("changes the name", async () => {
    const { agent: a } = await registerReader();
    const res = await a.patch("/api/me").send({ name: "  Rita R. " });
    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe("Rita R.");
  });

  it("changes the password only with the current password", async () => {
    const { agent: a } = await registerReader();
    const wrong = await a
      .post("/api/me/password")
      .send({ currentPassword: "not-my-password", newPassword: "another-good-password" });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.fields.currentPassword).toBeDefined();

    const ok = await a
      .post("/api/me/password")
      .send({ currentPassword: PASSWORD, newPassword: "another-good-password" });
    expect(ok.status).toBe(200);
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "rita@example.com", password: "another-good-password", portal: "reader" });
    expect(login.status).toBe(200);
  });

  it("requires login", async () => {
    expect((await request(app).patch("/api/me").send({ name: "X" })).status).toBe(401);
    expect((await request(app).post("/api/me/password").send({})).status).toBe(401);
  });
});

describe("request protection (TRD 7.4)", () => {
  it("rejects a state-changing request from another site", async () => {
    await registerReader();
    const res = await request(app)
      .post("/api/auth/login")
      .set("Origin", "https://evil.example")
      .send({ email: "rita@example.com", password: PASSWORD, portal: "reader" });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("BAD_ORIGIN");
  });

  it("accepts requests from the frontend origin", async () => {
    await registerReader();
    const res = await request(app)
      .post("/api/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: "rita@example.com", password: PASSWORD, portal: "reader" });
    expect(res.status).toBe(200);
  });

  it("allows GET requests from any origin (no state change)", async () => {
    const res = await request(app).get("/api/auth/me").set("Origin", "https://evil.example");
    expect(res.status).toBe(200);
  });
});
