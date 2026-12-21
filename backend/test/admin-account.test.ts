import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  adminSettingsProblems,
  describeAdminSync,
  syncAdminAccount,
} from "../src/services/admin-account.js";
import {
  ORIGIN,
  PASSWORD,
  adminSettings,
  agent,
  app,
  captureEmails,
  makeUser,
  prisma,
  registerReader,
  resetDb,
  wipeUsers,
} from "./helpers.js";

const NEW_PASSWORD = "a-brand-new-admin-pass";

beforeEach(async () => {
  vi.restoreAllMocks();
  await resetDb();
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

const login = (email: string, password: string) =>
  request(app)
    .post("/api/auth/login")
    .set("Origin", ORIGIN)
    .send({ email, password, portal: "admin" });

describe("admin settings from .env (PRD 3)", () => {
  it("explains each problem in plain English", () => {
    expect(
      adminSettingsProblems({ email: "admin@example.com", password: "long-enough-1" }),
    ).toEqual([]);
    expect(adminSettingsProblems({ email: "", password: "" })).toEqual([
      expect.stringMatching(/^ADMIN_EMAIL is required/),
      expect.stringMatching(/^ADMIN_PASSWORD is required/),
    ]);
    expect(adminSettingsProblems({ email: "nope", password: "short" })).toEqual([
      expect.stringMatching(/^ADMIN_EMAIL must be an email address/),
      expect.stringMatching(/^ADMIN_PASSWORD is too short: it must be at least 10 characters/),
    ]);
    expect(adminSettingsProblems({ email: "a@b.co", password: "change_me_please_123" })).toEqual([
      expect.stringMatching(/placeholder/),
    ]);
  });

  it("never puts the password in a message", () => {
    const password = "secret-but-9";
    const messages = adminSettingsProblems({ email: "x", password: password.slice(0, 9) });
    for (const m of messages) expect(m).not.toContain(password.slice(0, 9));
    expect(
      describeAdminSync({ action: "updated", email: "admin@example.com", demoted: [] }),
    ).not.toMatch(/secret/);
  });

  it("refuses to sync with invalid settings", async () => {
    await expect(
      syncAdminAccount(prisma, { email: "admin@example.com", password: "short" }),
    ).rejects.toThrow(/too short/);
  });
});

describe("syncAdminAccount", () => {
  it("leaves exactly one verified admin after the test setup wipes users", async () => {
    const admins = await prisma.user.findMany({ where: { role: "ADMIN" } });
    expect(admins).toHaveLength(1);
    expect(admins[0].email).toBe(adminSettings().email.toLowerCase());
    expect(admins[0].emailVerifiedAt).not.toBeNull();
    const res = await login(adminSettings().email, adminSettings().password);
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe("ADMIN");
  });

  it("creates the admin when it is missing", async () => {
    await wipeUsers();
    const result = await syncAdminAccount(prisma, adminSettings());
    expect(result.action).toBe("created");
    expect(await prisma.user.count({ where: { role: "ADMIN" } })).toBe(1);
  });

  it("is unchanged when the settings already match", async () => {
    const result = await syncAdminAccount(prisma, adminSettings());
    expect(result).toMatchObject({ action: "unchanged", demoted: [] });
  });

  it("updates the password: the old one stops working and the new one works", async () => {
    const { email, password } = adminSettings();
    const result = await syncAdminAccount(prisma, { email, password: NEW_PASSWORD });
    expect(result.action).toBe("updated");
    expect((await login(email, password)).status).toBe(401);
    expect((await login(email, NEW_PASSWORD)).status).toBe(200);
    const admin = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
    expect(admin.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(await bcrypt.compare(NEW_PASSWORD, admin.passwordHash)).toBe(true);
  });

  it("updates the email of the same admin row (history stays attached)", async () => {
    const before = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
    const result = await syncAdminAccount(prisma, {
      email: "New.Admin@Example.com",
      password: adminSettings().password,
    });
    expect(result).toMatchObject({ action: "updated", email: "new.admin@example.com" });
    const after = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
    expect(after.id).toBe(before.id);
    expect(after.email).toBe("new.admin@example.com");
    expect((await login("new.admin@example.com", adminSettings().password)).status).toBe(200);
  });

  it("marks an unverified admin email as verified", async () => {
    await prisma.user.updateMany({ where: { role: "ADMIN" }, data: { emailVerifiedAt: null } });
    await syncAdminAccount(prisma, adminSettings());
    const admin = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
    expect(admin.emailVerifiedAt).not.toBeNull();
  });

  it("keeps a single admin: any other admin row becomes a reader", async () => {
    const extra = await makeUser("ADMIN");
    const result = await syncAdminAccount(prisma, adminSettings());
    expect(result.demoted).toEqual([extra.user.email]);
    expect(await prisma.user.count({ where: { role: "ADMIN" } })).toBe(1);
    const demoted = await prisma.user.findUniqueOrThrow({ where: { id: extra.user.id } });
    expect(demoted.role).toBe("READER");
  });

  it("refuses to turn an existing reader or publisher into the admin", async () => {
    await registerReader(agent(), { email: "rita@example.com" });
    await expect(
      syncAdminAccount(prisma, { email: "rita@example.com", password: NEW_PASSWORD }),
    ).rejects.toThrow(/already used by a reader account/);
    const rita = await prisma.user.findUniqueOrThrow({ where: { email: "rita@example.com" } });
    expect(rita.role).toBe("READER");
  });
});

describe("no API can create, promote or re-password the admin", () => {
  it("register ignores a role in the body", async () => {
    const res = await request(app).post("/api/auth/register/publisher").set("Origin", ORIGIN).send({
      role: "ADMIN",
      organisationName: "Mallory Ltd",
      name: "Mallory",
      email: "mallory@example.com",
      password: PASSWORD,
    });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("PUBLISHER");
    expect(await prisma.user.count({ where: { role: "ADMIN" } })).toBe(1);
  });

  it("PATCH /me ignores a role field", async () => {
    const { agent: a } = await registerReader();
    const res = await a
      .patch("/api/me")
      .set("Origin", ORIGIN)
      .send({ name: "Rita", role: "ADMIN" });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe("READER");
  });

  it("the admin cannot change the password through the account page API", async () => {
    const a = agent();
    await a
      .post("/api/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: adminSettings().email, password: adminSettings().password, portal: "admin" });
    const res = await a
      .post("/api/me/password")
      .set("Origin", ORIGIN)
      .send({ currentPassword: adminSettings().password, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ADMIN_PASSWORD_MANAGED");
    expect((await login(adminSettings().email, adminSettings().password)).status).toBe(200);
  });

  it("forgot password sends nothing for the admin, with the usual response", async () => {
    const outbox = captureEmails();
    const res = await request(app)
      .post("/api/auth/forgot-password")
      .set("Origin", ORIGIN)
      .send({ email: adminSettings().email });
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/If an account exists/);
    expect(outbox).toHaveLength(0);
  });
});
