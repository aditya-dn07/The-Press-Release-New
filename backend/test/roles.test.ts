import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { loadUser, requireAuth, requireRole } from "../src/middleware/auth.js";
import { errorHandler } from "../src/middleware/error.js";
import { signSession } from "../src/services/auth.service.js";
import { captureEmails, prisma, registerPublisher, registerReader, resetDb } from "./helpers.js";

// The real publisher and admin routes arrive in M2 and M3; this checks the guards they will use.
const guarded = express();
guarded.use(cookieParser());
guarded.use(loadUser);
guarded.get("/any", requireAuth, (_req, res) => res.json({ ok: true }));
guarded.get("/publisher", requireRole("PUBLISHER"), (_req, res) => res.json({ ok: true }));
guarded.get("/admin", requireRole("ADMIN"), (_req, res) => res.json({ ok: true }));
guarded.use(errorHandler);

const cookieFor = (userId: string) => `tpr_session=${signSession(userId)}`;

beforeEach(async () => {
  vi.restoreAllMocks();
  await resetDb();
  captureEmails();
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe("role guards", () => {
  it("rejects anonymous requests with 401", async () => {
    for (const path of ["/any", "/publisher", "/admin"]) {
      const res = await request(guarded).get(path);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
    }
  });

  it("keeps readers out of publisher and admin routes", async () => {
    const { res } = await registerReader();
    const cookie = cookieFor(res.body.user.id);
    expect((await request(guarded).get("/any").set("Cookie", cookie)).status).toBe(200);
    expect((await request(guarded).get("/publisher").set("Cookie", cookie)).status).toBe(403);
    expect((await request(guarded).get("/admin").set("Cookie", cookie)).status).toBe(403);
  });

  it("lets publishers into publisher routes only", async () => {
    const { res } = await registerPublisher();
    const cookie = cookieFor(res.body.user.id);
    expect((await request(guarded).get("/publisher").set("Cookie", cookie)).status).toBe(200);
    expect((await request(guarded).get("/admin").set("Cookie", cookie)).status).toBe(403);
  });

  it("applies a role change immediately (role is read from the database, not the token)", async () => {
    const { res } = await registerReader();
    const cookie = cookieFor(res.body.user.id);
    expect((await request(guarded).get("/admin").set("Cookie", cookie)).status).toBe(403);
    await prisma.user.update({ where: { id: res.body.user.id }, data: { role: "ADMIN" } });
    expect((await request(guarded).get("/admin").set("Cookie", cookie)).status).toBe(200);
  });
});
