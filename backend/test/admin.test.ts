import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Email } from "../src/services/email.service.js";
import {
  ORIGIN,
  app,
  captureEmails,
  completeRelease,
  makePublisher,
  makeUser,
  prisma,
  resetDb,
} from "./helpers.js";

let outbox: Email[];

beforeEach(async () => {
  vi.restoreAllMocks();
  await resetDb();
  outbox = captureEmails();
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

const post = (path: string, cookie: string, body?: object) =>
  request(app).post(path).set("Origin", ORIGIN).set("Cookie", cookie).send(body);
const get = (path: string, cookie: string) => request(app).get(path).set("Cookie", cookie);

const REASON = "Please add a named media contact and check the figures.";

/** A verified publisher with one release submitted for review. */
async function pendingRelease(title = "Kiwi Widgets opens a new factory") {
  const pub = await makePublisher();
  const created = await post("/api/releases", pub.cookie, await completeRelease({ title }));
  const id = created.body.release.id as string;
  const submitted = await post(`/api/releases/${id}/submit`, pub.cookie, { declaration: true });
  expect(submitted.status).toBe(200);
  return { pub, id };
}

describe("admin permissions", () => {
  it("keeps visitors, readers and publishers out of every admin route", async () => {
    const reader = await makeUser("READER");
    const { pub, id } = await pendingRelease();
    const org = pub.organisation.id;
    const routes: [string, string][] = [
      ["get", "/api/admin/releases"],
      ["get", `/api/admin/releases/${id}`],
      ["post", `/api/admin/releases/${id}/approve`],
      ["post", `/api/admin/releases/${id}/reject`],
      ["post", `/api/admin/releases/${id}/unpublish`],
      ["post", `/api/admin/releases/${id}/feature`],
      ["get", "/api/admin/organisations"],
      ["post", `/api/admin/organisations/${org}/verify`],
      ["post", `/api/admin/organisations/${org}/suspend`],
      ["post", `/api/admin/organisations/${org}/reactivate`],
    ];
    for (const [method, path] of routes) {
      const anon =
        method === "get"
          ? await request(app).get(path)
          : await request(app).post(path).set("Origin", ORIGIN);
      expect(anon.status, `${method} ${path} anonymous`).toBe(401);
      for (const cookie of [reader.cookie, pub.cookie]) {
        const res = method === "get" ? await get(path, cookie) : await post(path, cookie, {});
        expect(res.status, `${method} ${path}`).toBe(403);
      }
    }
    expect((await prisma.release.findUniqueOrThrow({ where: { id } })).status).toBe("PENDING");
  });
});

describe("review queue and review page (FR-40, FR-41)", () => {
  it("lists pending releases oldest first with organisation, industry and region", async () => {
    const admin = await makeUser("ADMIN");
    const first = await pendingRelease("First release waiting for review");
    const second = await pendingRelease("Second release waiting for review");
    const res = await get("/api/admin/releases", admin.cookie);
    expect(res.status).toBe(200);
    expect(res.body.items.map((r: { id: string }) => r.id)).toEqual([first.id, second.id]);
    expect(res.body.items[0]).toMatchObject({
      organisation: { name: expect.any(String) },
      industry: { name: expect.any(String) },
      region: { name: expect.any(String) },
      submittedAt: expect.any(String),
    });
    expect(res.body.counts.PENDING).toBe(2);
  });

  it("shows the release with its rendered body and organisation; 404 for unknown ids", async () => {
    const admin = await makeUser("ADMIN");
    const { id } = await pendingRelease();
    const res = await get(`/api/admin/releases/${id}`, admin.cookie);
    expect(res.status).toBe(200);
    expect(res.body.release.bodyHtml).toContain("<h2>");
    expect(res.body.release.organisation).toMatchObject({ status: "VERIFIED" });
    expect(res.body.release.reviews).toEqual([]);
    const missing = await get(`/api/admin/releases/${crypto.randomUUID()}`, admin.cookie);
    expect(missing.status).toBe(404);
  });
});

describe("decisions (FR-41 to FR-44)", () => {
  it("approves: publishes, fixes the slug and publishedAt, records it and emails the publisher", async () => {
    const admin = await makeUser("ADMIN");
    const { pub, id } = await pendingRelease();
    const res = await post(`/api/admin/releases/${id}/approve`, admin.cookie);
    expect(res.status).toBe(200);
    const r = await prisma.release.findUniqueOrThrow({ where: { id }, include: { reviews: true } });
    expect(r.status).toBe("PUBLISHED");
    expect(r.slug).toBe("kiwi-widgets-opens-a-new-factory");
    expect(r.publishedAt).toBeInstanceOf(Date);
    expect(r.reviews).toMatchObject([{ decision: "APPROVED", reviewerId: admin.user.id }]);
    expect(outbox.at(-1)).toMatchObject({ to: { email: pub.user.email } });
    expect(outbox.at(-1)?.subject).toContain("Published");
    expect(outbox.at(-1)?.text).toContain(`/releases/${pub.organisation.slug}/${r.slug}`);

    // Slugs are unique per organisation: another organisation may use the same one.
    const other = await pendingRelease();
    await post(`/api/admin/releases/${other.id}/approve`, admin.cookie);
    const r2 = await prisma.release.findUniqueOrThrow({ where: { id: other.id } });
    expect(r2.slug).toBe("kiwi-widgets-opens-a-new-factory");

    // Approving twice is refused.
    const again = await post(`/api/admin/releases/${id}/approve`, admin.cookie);
    expect(again.status).toBe(409);
  });

  it("rejects only with a reason of 20+ characters, keeps the history across resubmission", async () => {
    const admin = await makeUser("ADMIN");
    const { pub, id } = await pendingRelease();

    const noReason = await post(`/api/admin/releases/${id}/reject`, admin.cookie, {});
    expect(noReason.status).toBe(400);
    expect(noReason.body.error.fields.reason).toBeTruthy();
    const short = await post(`/api/admin/releases/${id}/reject`, admin.cookie, {
      reason: "Too short",
    });
    expect(short.status).toBe(400);
    expect((await prisma.release.findUniqueOrThrow({ where: { id } })).status).toBe("PENDING");

    const res = await post(`/api/admin/releases/${id}/reject`, admin.cookie, { reason: REASON });
    expect(res.status).toBe(200);
    expect(res.body.release.status).toBe("REJECTED");
    expect(outbox.at(-1)?.subject).toContain("Changes needed");
    expect(outbox.at(-1)?.text).toContain(REASON);

    // The publisher sees the reason, edits (back to Draft) and resubmits.
    const mine = await get(`/api/releases/${id}`, pub.cookie);
    expect(mine.body.release.rejectionReason).toBe(REASON);
    await request(app)
      .patch(`/api/releases/${id}`)
      .set("Origin", ORIGIN)
      .set("Cookie", pub.cookie)
      .send(await completeRelease({ contactName: "Named Person" }));
    await post(`/api/releases/${id}/submit`, pub.cookie, { declaration: true });
    await post(`/api/admin/releases/${id}/approve`, admin.cookie);

    const page = await get(`/api/admin/releases/${id}`, admin.cookie);
    expect(page.body.release.status).toBe("PUBLISHED");
    expect(
      page.body.release.reviews.map((r: { decision: string; reason: string | null }) => [
        r.decision,
        r.reason,
      ]),
    ).toEqual([
      ["APPROVED", null],
      ["REJECTED", REASON],
    ]);
    expect(page.body.release.reviews[0].reviewer.name).toBe("Test ADMIN");
  });

  it("unpublishes with a reason, unfeatures and keeps publishedAt", async () => {
    const admin = await makeUser("ADMIN");
    const { id } = await pendingRelease();
    const early = await post(`/api/admin/releases/${id}/unpublish`, admin.cookie, {
      reason: REASON,
    });
    expect(early.status).toBe(409);
    await post(`/api/admin/releases/${id}/approve`, admin.cookie);
    await post(`/api/admin/releases/${id}/feature`, admin.cookie, { featured: true });

    const short = await post(`/api/admin/releases/${id}/unpublish`, admin.cookie, { reason: "no" });
    expect(short.status).toBe(400);
    const res = await post(`/api/admin/releases/${id}/unpublish`, admin.cookie, { reason: REASON });
    expect(res.status).toBe(200);
    const r = await prisma.release.findUniqueOrThrow({ where: { id }, include: { reviews: true } });
    expect(r).toMatchObject({ status: "WITHDRAWN", featured: false, featuredAt: null });
    expect(r.publishedAt).toBeInstanceOf(Date); // never changes once set
    expect(r.reviews.map((x) => x.decision).sort()).toEqual(["APPROVED", "UNPUBLISHED"]);
  });

  it("features and unfeatures published releases only", async () => {
    const admin = await makeUser("ADMIN");
    const { id } = await pendingRelease();
    const notYet = await post(`/api/admin/releases/${id}/feature`, admin.cookie, {
      featured: true,
    });
    expect(notYet.status).toBe(409);
    await post(`/api/admin/releases/${id}/approve`, admin.cookie);
    const bad = await post(`/api/admin/releases/${id}/feature`, admin.cookie, { featured: "yes" });
    expect(bad.status).toBe(400);
    await post(`/api/admin/releases/${id}/feature`, admin.cookie, { featured: true });
    let r = await prisma.release.findUniqueOrThrow({ where: { id } });
    expect(r.featured).toBe(true);
    expect(r.featuredAt).toBeInstanceOf(Date);
    await post(`/api/admin/releases/${id}/feature`, admin.cookie, { featured: false });
    r = await prisma.release.findUniqueOrThrow({ where: { id } });
    expect(r).toMatchObject({ featured: false, featuredAt: null });
  });

  it("will not publish a release whose organisation was suspended after submitting", async () => {
    const admin = await makeUser("ADMIN");
    const { pub, id } = await pendingRelease();
    await post(`/api/admin/organisations/${pub.organisation.id}/suspend`, admin.cookie);
    const res = await post(`/api/admin/releases/${id}/approve`, admin.cookie);
    expect(res.status).toBe(409);
    expect((await prisma.release.findUniqueOrThrow({ where: { id } })).status).toBe("PENDING");
  });
});

describe("organisations (FR-31, FR-45)", () => {
  it("lists and filters by status with counts", async () => {
    const admin = await makeUser("ADMIN");
    await makePublisher({ orgStatus: "PENDING" });
    await makePublisher({ orgStatus: "VERIFIED" });
    const all = await get("/api/admin/organisations", admin.cookie);
    expect(all.body.items).toHaveLength(2);
    expect(all.body.counts).toEqual({ PENDING: 1, VERIFIED: 1, SUSPENDED: 0 });
    const pending = await get("/api/admin/organisations?status=PENDING", admin.cookie);
    expect(pending.body.items).toHaveLength(1);
    expect(pending.body.items[0]).toMatchObject({
      status: "PENDING",
      owner: { email: expect.any(String), emailVerified: true },
      releaseCount: 0,
    });
  });

  it("verifies (with an email), suspends and reactivates; refuses other changes", async () => {
    const admin = await makeUser("ADMIN");
    const pub = await makePublisher({ orgStatus: "PENDING" });
    const org = pub.organisation.id;
    const path = (a: string) => `/api/admin/organisations/${org}/${a}`;

    expect((await post(path("reactivate"), admin.cookie)).status).toBe(409);
    const verified = await post(path("verify"), admin.cookie);
    expect(verified.status).toBe(200);
    expect(verified.body.organisation.status).toBe("VERIFIED");
    expect(outbox.at(-1)).toMatchObject({ to: { email: pub.user.email } });
    expect(outbox.at(-1)?.subject).toContain("is verified");
    expect((await post(path("verify"), admin.cookie)).status).toBe(409);

    expect((await post(path("suspend"), admin.cookie)).body.organisation.status).toBe("SUSPENDED");
    // A suspended organisation cannot submit.
    const created = await post("/api/releases", pub.cookie, await completeRelease());
    const submit = await post(`/api/releases/${created.body.release.id}/submit`, pub.cookie, {
      declaration: true,
    });
    expect(submit.status).toBe(403);
    expect(submit.body.error.code).toBe("ORGANISATION_NOT_VERIFIED");

    expect((await post(path("reactivate"), admin.cookie)).body.organisation.status).toBe(
      "VERIFIED",
    );
    expect(
      (await post(`/api/admin/organisations/${crypto.randomUUID()}/verify`, admin.cookie)).status,
    ).toBe(404);
  });
});
