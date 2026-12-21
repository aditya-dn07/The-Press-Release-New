import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { ReleaseStatus } from "../src/generated/prisma/client.js";
import { app, makePublisher, makeUser, prisma, resetDb, taxonomyIds } from "./helpers.js";

// Admin overview (FR-39): counts of people, organisations and releases, and the per publisher table.

beforeEach(resetDb);
afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

let n = 0;
async function release(organisationId: string, status: ReleaseStatus, extra: object = {}) {
  n += 1;
  return prisma.release.create({
    data: {
      organisationId,
      status,
      title: `Overview release ${n}`,
      summary: "A summary that is long enough for a release card to show.",
      bodyJson: { type: "doc", content: [] },
      bodyHtml: "<p>Body</p>",
      bodyText: "Body",
      wordCount: 1,
      contactName: "Media",
      contactEmail: "media@example.com",
      ...(await taxonomyIds()),
      ...(status === "PUBLISHED" ? { slug: `overview-${n}`, publishedAt: new Date() } : {}),
      ...(status === "PENDING" ? { submittedAt: new Date(Date.now() - 3 * 86_400_000) } : {}),
      ...extra,
    },
  });
}

describe("GET /api/admin/overview", () => {
  it("is for the admin only", async () => {
    expect((await request(app).get("/api/admin/overview")).status).toBe(401);
    const reader = await makeUser("READER");
    const res = await request(app).get("/api/admin/overview").set("Cookie", reader.cookie);
    expect(res.status).toBe(403);
  });

  it("counts readers, publishers, organisations and releases, and ranks publishers by live releases", async () => {
    const admin = await makeUser("ADMIN");
    await makeUser("READER");
    await makeUser("READER");
    await prisma.user.updateMany({ where: { role: "READER" }, data: { emailVerifiedAt: null } });
    const busy = await makePublisher();
    const quiet = await makePublisher({ orgStatus: "PENDING", emailVerified: false });
    await makePublisher({ orgStatus: "SUSPENDED" });

    await release(busy.organisation.id, "PUBLISHED", { featured: true, featuredAt: new Date() });
    await release(busy.organisation.id, "PUBLISHED");
    await release(busy.organisation.id, "PENDING");
    await release(quiet.organisation.id, "DRAFT");
    await release(quiet.organisation.id, "PUBLISHED", {
      publishedAt: new Date(Date.now() - 60 * 86_400_000),
    });

    const res = await request(app).get("/api/admin/overview").set("Cookie", admin.cookie);
    expect(res.status).toBe(200);
    const o = res.body;
    expect(o.users).toEqual({
      readers: 2,
      publishers: 3,
      readersUnverified: 2,
      publishersUnverified: 1,
      newReaders30d: 2,
      newPublishers30d: 3,
    });
    expect(o.organisations).toEqual({ PENDING: 1, VERIFIED: 1, SUSPENDED: 1, total: 3 });
    expect(o.releases).toMatchObject({
      DRAFT: 1,
      PENDING: 1,
      PUBLISHED: 3,
      REJECTED: 0,
      WITHDRAWN: 0,
      total: 5,
      published30d: 2,
      featured: 1,
      oldestPendingAt: expect.any(String),
    });

    expect(o.publishers.map((p: { id: string }) => p.id)).toEqual([
      busy.organisation.id,
      quiet.organisation.id,
      expect.any(String),
    ]);
    expect(o.publishers[0]).toMatchObject({
      name: busy.organisation.name,
      slug: busy.organisation.slug,
      status: "VERIFIED",
      ownerName: "Test Publisher",
      isDemo: false,
      live: 2,
      pending: 1,
      drafts: 0,
      total: 3,
      lastPublishedAt: expect.any(String),
    });
    expect(o.publishers[1]).toMatchObject({ live: 1, drafts: 1, total: 2, status: "PENDING" });
    expect(o.publishers[2]).toMatchObject({ live: 0, total: 0, lastPublishedAt: null });
    expect(o.publishersShown).toBe(3);
    // The overview never exposes emails or password hashes.
    expect(JSON.stringify(o)).not.toMatch(/"(email|passwordHash)"/);
  });

  it("works with no data beyond the admin", async () => {
    const res = await request(app)
      .get("/api/admin/overview")
      .set("Cookie", (await makeUser("ADMIN")).cookie);
    expect(res.status).toBe(200);
    expect(res.body.users.readers).toBe(0);
    expect(res.body.releases.total).toBe(0);
    expect(res.body.releases.oldestPendingAt).toBeNull();
    expect(res.body.publishers).toEqual([]);
  });
});
