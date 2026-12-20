import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SHORTLIST_MAX } from "../src/config/limits.js";
import { ORIGIN, app, makePublisher, makeUser, prisma, resetDb, taxonomyIds } from "./helpers.js";

// Reader shortlist (FR-20 to FR-23, TRD 15: add, remove, and listing after unpublish).

beforeEach(async () => {
  vi.restoreAllMocks();
  await resetDb();
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

async function publicRelease(organisationId: string, title = "A public release to save") {
  return prisma.release.create({
    data: {
      organisationId,
      slug: `saved-${crypto.randomUUID().slice(0, 8)}`,
      status: "PUBLISHED",
      publishedAt: new Date(),
      title,
      summary: "A summary that is long enough for a release card to show.",
      bodyJson: { type: "doc", content: [] },
      bodyHtml: "<p>Body</p>",
      bodyText: "Body",
      wordCount: 1,
      contactName: "Media",
      contactEmail: "media@example.com",
      ...(await taxonomyIds()),
    },
  });
}

const as = (cookie: string) => ({
  get: (path: string) => request(app).get(path).set("Cookie", cookie),
  put: (path: string) => request(app).put(path).set("Origin", ORIGIN).set("Cookie", cookie),
  del: (path: string) => request(app).delete(path).set("Origin", ORIGIN).set("Cookie", cookie),
});

describe("shortlist", () => {
  it("needs a login", async () => {
    expect((await request(app).get("/api/me/shortlist")).status).toBe(401);
    expect((await request(app).get("/api/me/shortlist/ids")).status).toBe(401);
    const id = crypto.randomUUID();
    expect((await request(app).put(`/api/me/shortlist/${id}`).set("Origin", ORIGIN)).status).toBe(
      401,
    );
    expect(
      (await request(app).delete(`/api/me/shortlist/${id}`).set("Origin", ORIGIN)).status,
    ).toBe(401);
  });

  it("adds (idempotently), lists newest saved first, and removes", async () => {
    const pub = await makePublisher();
    const first = await publicRelease(pub.organisation.id, "First saved");
    const second = await publicRelease(pub.organisation.id, "Second saved");
    const reader = as((await makeUser("READER")).cookie);

    expect((await reader.put(`/api/me/shortlist/${first.id}`)).status).toBe(201);
    expect((await reader.put(`/api/me/shortlist/${first.id}`)).status).toBe(200); // again: fine
    expect((await reader.put(`/api/me/shortlist/${second.id}`)).status).toBe(201);

    const list = await reader.get("/api/me/shortlist");
    expect(list.status).toBe(200);
    expect(list.body.max).toBe(SHORTLIST_MAX);
    expect(list.body.items.map((i: { release: { title: string } }) => i.release.title)).toEqual([
      "Second saved",
      "First saved",
    ]);
    expect(list.body.items[0]).toMatchObject({
      available: true,
      releaseId: second.id,
      savedAt: expect.any(String),
      release: { slug: second.slug, organisation: { name: expect.any(String) } },
    });
    expect((await reader.get("/api/me/shortlist/ids")).body.ids.sort()).toEqual(
      [first.id, second.id].sort(),
    );

    expect((await reader.del(`/api/me/shortlist/${first.id}`)).status).toBe(204);
    expect((await reader.del(`/api/me/shortlist/${first.id}`)).status).toBe(204); // again: fine
    expect((await reader.get("/api/me/shortlist")).body.items).toHaveLength(1);
  });

  it("keeps each user's shortlist separate", async () => {
    const pub = await makePublisher();
    const r = await publicRelease(pub.organisation.id);
    const a = as((await makeUser("READER")).cookie);
    const b = as((await makeUser("READER")).cookie);
    await a.put(`/api/me/shortlist/${r.id}`);
    expect((await b.get("/api/me/shortlist")).body.items).toEqual([]);
    await b.del(`/api/me/shortlist/${r.id}`);
    expect((await a.get("/api/me/shortlist")).body.items).toHaveLength(1);
  });

  it("refuses releases that are not public, and unknown or malformed ids", async () => {
    const pub = await makePublisher();
    const draft = await prisma.release.update({
      where: { id: (await publicRelease(pub.organisation.id)).id },
      data: { status: "DRAFT" },
    });
    const reader = as((await makeUser("READER")).cookie);
    expect((await reader.put(`/api/me/shortlist/${draft.id}`)).status).toBe(404);
    expect((await reader.put(`/api/me/shortlist/${crypto.randomUUID()}`)).status).toBe(404);
    expect((await reader.put("/api/me/shortlist/not-a-uuid")).status).toBe(404);
  });

  it("shows unpublished and suspended releases as no longer available, and still removes them", async () => {
    const pub = await makePublisher();
    const other = await makePublisher();
    const unpublished = await publicRelease(pub.organisation.id, "Later unpublished");
    const suspended = await publicRelease(other.organisation.id, "Organisation later suspended");
    const reader = as((await makeUser("READER")).cookie);
    await reader.put(`/api/me/shortlist/${unpublished.id}`);
    await reader.put(`/api/me/shortlist/${suspended.id}`);

    await prisma.release.update({ where: { id: unpublished.id }, data: { status: "WITHDRAWN" } });
    await prisma.organisation.update({
      where: { id: other.organisation.id },
      data: { status: "SUSPENDED" },
    });

    const list = await reader.get("/api/me/shortlist");
    expect(list.body.items).toHaveLength(2);
    for (const item of list.body.items) {
      expect(item.available).toBe(false);
      expect(item.release).toBeUndefined(); // no content of a hidden release is returned
      expect(item.title).toEqual(expect.any(String));
    }
    expect((await reader.del(`/api/me/shortlist/${unpublished.id}`)).status).toBe(204);
    expect((await reader.get("/api/me/shortlist")).body.items).toHaveLength(1);
  });

  it(`stops at ${SHORTLIST_MAX} saved releases`, async () => {
    const pub = await makePublisher();
    const { user, cookie } = await makeUser("READER");
    const releases = await Promise.all([
      publicRelease(pub.organisation.id, "Saved before the limit"),
      publicRelease(pub.organisation.id, "One too many"),
    ]);
    // Fill the list directly: 499 placeholder releases plus one real save.
    const filler = Array.from({ length: SHORTLIST_MAX - 1 });
    const many = await prisma.release.createManyAndReturn({
      data: filler.map((_, i) => ({
        organisationId: pub.organisation.id,
        slug: `filler-${i}-${crypto.randomUUID().slice(0, 6)}`,
        status: "PUBLISHED" as const,
        publishedAt: new Date(),
        title: `Filler ${i}`,
        summary: "Filler summary",
        bodyJson: {},
        bodyHtml: "",
        bodyText: "",
        wordCount: 0,
        contactName: "x",
        contactEmail: "x@example.com",
        industryId: releases[0].industryId,
        regionId: releases[0].regionId,
      })),
      select: { id: true },
    });
    await prisma.shortlist.createMany({
      data: many.map((r) => ({ userId: user.id, releaseId: r.id })),
    });
    const reader = as(cookie);
    expect((await reader.put(`/api/me/shortlist/${releases[0].id}`)).status).toBe(201);
    const full = await reader.put(`/api/me/shortlist/${releases[1].id}`);
    expect(full.status).toBe(409);
    expect(full.body.error.code).toBe("SHORTLIST_FULL");
    // Re-saving one that is already there still works when full.
    expect((await reader.put(`/api/me/shortlist/${releases[0].id}`)).status).toBe(200);
  });

  it("works for publishers and admins too (any logged-in user, TRD 7.3)", async () => {
    const pub = await makePublisher();
    const r = await publicRelease(pub.organisation.id);
    for (const cookie of [pub.cookie, (await makeUser("ADMIN")).cookie]) {
      expect((await as(cookie).put(`/api/me/shortlist/${r.id}`)).status).toBe(201);
    }
  });
});
