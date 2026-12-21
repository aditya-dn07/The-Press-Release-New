import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReleaseStatus } from "../src/generated/prisma/client.js";
import { imageStore } from "../src/services/image.service.js";
import {
  STATUSES,
  TRANSITIONS,
  canTransition,
  changeStatus,
  type Actor,
} from "../src/services/release.service.js";
import {
  app,
  completeRelease,
  imagePrefix,
  makePublisher,
  makeUser,
  prisma,
  resetDb,
  taxonomyIds,
} from "./helpers.js";

beforeEach(async (ctx) => {
  vi.restoreAllMocks();
  // The 60 transition-table cases are pure functions and need no database reset.
  if (ctx.task.name.startsWith("allows ") || ctx.task.name.startsWith("forbids ")) return;
  await resetDb();
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

const as = (cookie: string) => ({
  get: (path: string) => request(app).get(path).set("Cookie", cookie),
  post: (path: string, body?: object) => request(app).post(path).set("Cookie", cookie).send(body),
  patch: (path: string, body: object) => request(app).patch(path).set("Cookie", cookie).send(body),
  del: (path: string) => request(app).delete(path).set("Cookie", cookie),
});

async function createDraft(cookie: string, overrides: Record<string, unknown> = {}) {
  const res = await as(cookie).post("/api/releases", await completeRelease(overrides));
  expect(res.status).toBe(201);
  return res.body.release as { id: string; code: string; status: ReleaseStatus; slug: string };
}

/** Puts a release straight into a status without going through the admin routes. */
async function forceStatus(id: string, status: ReleaseStatus, reason?: string) {
  await prisma.release.update({ where: { id }, data: { status } });
  if (reason) {
    const admin = await makeUser("ADMIN");
    await prisma.releaseReview.create({
      data: { releaseId: id, reviewerId: admin.user.id, decision: "REJECTED", reason },
    });
  }
}

describe("status transition table (TRD 12)", () => {
  const allowed = new Set([
    "new>DRAFT:PUBLISHER",
    "DRAFT>PENDING:PUBLISHER",
    "PENDING>PUBLISHED:ADMIN",
    "PENDING>REJECTED:ADMIN",
    "REJECTED>DRAFT:PUBLISHER",
    "PUBLISHED>WITHDRAWN:ADMIN",
  ]);

  it("has exactly the six transitions from the TRD", () => {
    expect(TRANSITIONS).toHaveLength(6);
  });

  // Every (from, to, actor) combination: 6 x 5 x 2 = 60 cases.
  const froms: (ReleaseStatus | null)[] = [null, ...STATUSES];
  for (const from of froms)
    for (const to of STATUSES)
      for (const by of ["PUBLISHER", "ADMIN"] as Actor[]) {
        const key = `${from ?? "new"}>${to}:${by}`;
        it(`${allowed.has(key) ? "allows" : "forbids"} ${key}`, () => {
          expect(canTransition(from, to, by)).toBe(allowed.has(key));
        });
      }

  it("changeStatus applies an allowed change and refuses a forbidden one or a stale status", async () => {
    const { cookie } = await makePublisher();
    const { id } = await createDraft(cookie);
    await expect(changeStatus(prisma, id, "DRAFT", "PUBLISHED", "PUBLISHER")).rejects.toMatchObject(
      {
        status: 409,
        code: "INVALID_STATUS_CHANGE",
      },
    );
    await expect(changeStatus(prisma, id, "DRAFT", "PENDING", "ADMIN")).rejects.toMatchObject({
      code: "INVALID_STATUS_CHANGE",
    });
    await changeStatus(prisma, id, "DRAFT", "PENDING", "PUBLISHER");
    // A second request still believing the release is a draft loses the race.
    await expect(changeStatus(prisma, id, "DRAFT", "PENDING", "PUBLISHER")).rejects.toMatchObject({
      code: "STATUS_CHANGED",
    });
    await changeStatus(prisma, id, "PENDING", "PUBLISHED", "ADMIN");
    await changeStatus(prisma, id, "PUBLISHED", "WITHDRAWN", "ADMIN");
    expect((await prisma.release.findUniqueOrThrow({ where: { id } })).status).toBe("WITHDRAWN");
  });
});

describe("permissions (TRD 7.3)", () => {
  it("returns 404 for another organisation's release on every route", async () => {
    const owner = await makePublisher();
    const other = await makePublisher();
    const { id } = await createDraft(owner.cookie);
    const them = as(other.cookie);
    const body = await completeRelease();
    expect((await them.get(`/api/releases/${id}`)).status).toBe(404);
    expect((await them.patch(`/api/releases/${id}`, body)).status).toBe(404);
    expect((await them.del(`/api/releases/${id}`)).status).toBe(404);
    expect((await them.post(`/api/releases/${id}/submit`, { declaration: true })).status).toBe(404);
    expect((await them.post(`/api/releases/${id}/duplicate`)).status).toBe(404);
    const list = await them.get("/api/releases");
    expect(list.body.items).toEqual([]);
    // Unchanged for the owner.
    expect((await as(owner.cookie).get(`/api/releases/${id}`)).body.release.status).toBe("DRAFT");
  });

  it("keeps readers, admins and logged-out visitors out of publisher routes", async () => {
    const reader = await makeUser("READER");
    const admin = await makeUser("ADMIN");
    for (const cookie of [reader.cookie, admin.cookie]) {
      expect((await as(cookie).get("/api/releases")).status).toBe(403);
      expect((await as(cookie).get("/api/organisation")).status).toBe(403);
      expect((await as(cookie).post("/api/uploads/image")).status).toBe(403);
    }
    expect((await request(app).get("/api/releases")).status).toBe(401);
    expect((await request(app).post("/api/releases").send({})).status).toBe(401);
  });
});

describe("drafts", () => {
  it("creates a draft from the editor's fields and lists it with counts", async () => {
    const { cookie } = await makePublisher();
    const created = await as(cookie).post("/api/releases", await completeRelease());
    expect(created.status).toBe(201);
    const r = created.body.release;
    expect(r).toMatchObject({ status: "DRAFT", editable: true, city: "Hamilton" });
    expect(r.bodyHtml).toContain("<h2>Opening day</h2>");
    expect(r.wordCount).toBeGreaterThanOrEqual(60);
    // Drafts have no public slug yet, only their short code.
    expect(r.slug).toBeNull();
    expect(r.code).toMatch(/^[a-z0-9]{8}$/);

    const list = await as(cookie).get("/api/releases");
    expect(list.body.items).toHaveLength(1);
    expect(list.body.counts).toMatchObject({ DRAFT: 1, PENDING: 0 });
    expect((await as(cookie).get("/api/releases?status=PENDING")).body.items).toHaveLength(0);
  });

  it("saves an incomplete draft but needs an industry and a region", async () => {
    const { cookie } = await makePublisher();
    const ids = await taxonomyIds();
    const ok = await as(cookie).post("/api/releases", { title: "Short", ...ids });
    expect(ok.status).toBe(201);
    expect(ok.body.release.wordCount).toBe(0);
    const bad = await as(cookie).post("/api/releases", { title: "No taxonomy" });
    expect(bad.status).toBe(400);
    expect(bad.body.error.fields).toHaveProperty("industryId");
    expect(bad.body.error.fields).toHaveProperty("regionId");
    const unknown = await as(cookie).post("/api/releases", {
      industryId: "nope",
      regionId: "nope",
    });
    expect(unknown.body.error.fields).toEqual({
      industryId: "Choose an industry from the list",
      regionId: "Choose a region from the list",
    });
  });

  it("refuses a body with disallowed content and changes nothing", async () => {
    const { cookie } = await makePublisher();
    const { id } = await createDraft(cookie);
    const res = await as(cookie).patch(
      `/api/releases/${id}`,
      await completeRelease({
        bodyJson: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "x",
                  marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
                },
              ],
            },
          ],
        },
      }),
    );
    expect(res.status).toBe(400);
    expect(res.body.error.fields.bodyJson).toMatch(/Links must/);
    const stored = await prisma.release.findUniqueOrThrow({ where: { id } });
    expect(stored.bodyHtml).not.toContain("javascript");
  });

  it("ignores bodyHtml and bodyText sent by the client", async () => {
    const { cookie } = await makePublisher();
    const res = await as(cookie).post(
      "/api/releases",
      await completeRelease({ bodyHtml: "<script>alert(1)</script>", bodyText: "spoof" }),
    );
    expect(res.status).toBe(201);
    expect(res.body.release.bodyHtml).not.toContain("<script");
  });

  it("requires alt text with a cover image, and only our own image URLs", async () => {
    const { cookie } = await makePublisher();
    const noAlt = await as(cookie).post(
      "/api/releases",
      await completeRelease({ coverImageUrl: `${imagePrefix()}v1/cover.jpg` }),
    );
    expect(noAlt.status).toBe(400);
    expect(noAlt.body.error.fields).toHaveProperty("coverImageAlt");
    const foreign = await as(cookie).post(
      "/api/releases",
      await completeRelease({
        coverImageUrl: "https://evil.example.com/x.jpg",
        coverImageAlt: "x",
      }),
    );
    expect(foreign.body.error.fields).toHaveProperty("coverImageUrl");
    const ok = await as(cookie).post(
      "/api/releases",
      await completeRelease({
        coverImageUrl: `${imagePrefix()}v1/cover.jpg`,
        coverImagePublicId: "the-press-release/x/cover",
        coverImageAlt: "Factory at dawn",
      }),
    );
    expect(ok.status).toBe(201);
    expect(ok.body.release.coverImageAlt).toBe("Factory at dawn");
  });

  it("deletes drafts only", async () => {
    const { cookie } = await makePublisher();
    const draft = await createDraft(cookie);
    expect((await as(cookie).del(`/api/releases/${draft.id}`)).status).toBe(204);
    expect(await prisma.release.count()).toBe(0);
    for (const status of ["PENDING", "PUBLISHED", "REJECTED", "WITHDRAWN"] as const) {
      const r = await createDraft(cookie);
      await forceStatus(r.id, status);
      const res = await as(cookie).del(`/api/releases/${r.id}`);
      expect(res.status, status).toBe(409);
    }
  });

  it("duplicates any release as a new draft", async () => {
    const { cookie } = await makePublisher();
    const original = await createDraft(cookie);
    await forceStatus(original.id, "PUBLISHED");
    const res = await as(cookie).post(`/api/releases/${original.id}/duplicate`);
    expect(res.status).toBe(201);
    expect(res.body.release).toMatchObject({
      status: "DRAFT",
      title: "Kiwi Widgets opens a new factory",
    });
    expect(res.body.release.id).not.toBe(original.id);
    expect(res.body.release.code).not.toBe(original.code);
    expect(res.body.release.slug).toBeNull();
    expect(res.body.release.publishedAt).toBeNull();
  });
});

describe("editing by status (PRD 5)", () => {
  it("locks Pending, Published and Withdrawn releases", async () => {
    const { cookie } = await makePublisher();
    for (const status of ["PENDING", "PUBLISHED", "WITHDRAWN"] as const) {
      const r = await createDraft(cookie);
      await forceStatus(r.id, status);
      const res = await as(cookie).patch(
        `/api/releases/${r.id}`,
        await completeRelease({ title: "Changed title here" }),
      );
      expect(res.status, status).toBe(409);
      expect(res.body.error.code).toBe("RELEASE_LOCKED");
      expect((await prisma.release.findUniqueOrThrow({ where: { id: r.id } })).title).toBe(
        "Kiwi Widgets opens a new factory",
      );
    }
  });

  it("shows the rejection reason, and editing a Rejected release moves it back to Draft", async () => {
    const { cookie } = await makePublisher();
    const r = await createDraft(cookie);
    await forceStatus(r.id, "REJECTED", "Please add a media contact phone number.");
    const shown = await as(cookie).get(`/api/releases/${r.id}`);
    expect(shown.body.release).toMatchObject({
      status: "REJECTED",
      editable: true,
      rejectionReason: "Please add a media contact phone number.",
    });
    expect((await as(cookie).get("/api/releases")).body.items[0].rejectionReason).toMatch(/phone/);

    const edited = await as(cookie).patch(
      `/api/releases/${r.id}`,
      await completeRelease({ contactPhone: "021 123 4567" }),
    );
    expect(edited.status).toBe(200);
    expect(edited.body.release).toMatchObject({ status: "DRAFT", rejectionReason: null });
    // And it can be resubmitted.
    const resubmitted = await as(cookie).post(`/api/releases/${r.id}/submit`, {
      declaration: true,
    });
    expect(resubmitted.status).toBe(200);
    expect(resubmitted.body.release.status).toBe("PENDING");
  });
});

describe("submit (FR-35, TRD 7.3)", () => {
  it("submits a complete draft from a verified publisher", async () => {
    const { cookie } = await makePublisher();
    const r = await createDraft(cookie);
    const res = await as(cookie).post(`/api/releases/${r.id}/submit`, { declaration: true });
    expect(res.status).toBe(200);
    expect(res.body.release.status).toBe("PENDING");
    expect(res.body.release.submittedAt).toBeTruthy();
    expect(res.body.release.editable).toBe(false);
    // Already pending: cannot submit again.
    const again = await as(cookie).post(`/api/releases/${r.id}/submit`, { declaration: true });
    expect(again.status).toBe(409);
  });

  it("lists everything missing, including the declaration", async () => {
    const { cookie } = await makePublisher();
    const ids = await taxonomyIds();
    const r = (await as(cookie).post("/api/releases", { title: "Too short", ...ids })).body.release;
    const res = await as(cookie).post(`/api/releases/${r.id}/submit`, {});
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe("Your release is not ready to submit");
    expect(Object.keys(res.body.error.fields).sort()).toEqual(
      ["bodyJson", "contactEmail", "contactName", "declaration", "summary", "title"].sort(),
    );
    expect(res.body.error.fields.bodyJson).toMatch(/50 to 1,500 words \(now 0\)/);
    expect((await prisma.release.findUniqueOrThrow({ where: { id: r.id } })).status).toBe("DRAFT");
  });

  it("refuses publishers whose email or organisation is not verified", async () => {
    const pendingOrg = await makePublisher({ orgStatus: "PENDING" });
    const r1 = await createDraft(pendingOrg.cookie);
    const res1 = await as(pendingOrg.cookie).post(`/api/releases/${r1.id}/submit`, {
      declaration: true,
    });
    expect(res1.status).toBe(403);
    expect(res1.body.error.code).toBe("ORGANISATION_NOT_VERIFIED");

    const suspended = await makePublisher({ orgStatus: "SUSPENDED" });
    const r2 = await createDraft(suspended.cookie);
    const res2 = await as(suspended.cookie).post(`/api/releases/${r2.id}/submit`, {
      declaration: true,
    });
    expect(res2.body.error.code).toBe("ORGANISATION_NOT_VERIFIED");

    const unverified = await makePublisher({ emailVerified: false });
    const r3 = await createDraft(unverified.cookie);
    const res3 = await as(unverified.cookie).post(`/api/releases/${r3.id}/submit`, {
      declaration: true,
    });
    expect(res3.status).toBe(403);
    expect(res3.body.error.code).toBe("EMAIL_NOT_VERIFIED");
  });

  it("only submits drafts", async () => {
    const { cookie } = await makePublisher();
    for (const status of ["REJECTED", "PUBLISHED", "WITHDRAWN"] as const) {
      const r = await createDraft(cookie);
      await forceStatus(r.id, status);
      const res = await as(cookie).post(`/api/releases/${r.id}/submit`, { declaration: true });
      expect(res.status, status).toBe(409);
    }
  });
});

describe("organisation profile (FR-30)", () => {
  it("reads and updates the profile but never the status", async () => {
    const { cookie, organisation } = await makePublisher({ orgStatus: "PENDING" });
    const res = await as(cookie).patch("/api/organisation", {
      name: "Kiwi Widgets Limited",
      website: "kiwiwidgets.co.nz",
      description: "We make widgets.",
      boilerplate: "Kiwi Widgets has made widgets in Hamilton since 1999.",
      contactName: "Paula Press",
      contactEmail: "MEDIA@kiwiwidgets.co.nz",
      contactPhone: "07 123 4567",
      logoUrl: `${imagePrefix()}v1/logo.png`,
      status: "VERIFIED",
    });
    expect(res.status).toBe(200);
    expect(res.body.organisation).toMatchObject({
      name: "Kiwi Widgets Limited",
      website: "https://kiwiwidgets.co.nz",
      contactEmail: "media@kiwiwidgets.co.nz",
      status: "PENDING",
      slug: organisation.slug,
    });
    expect((await as(cookie).get("/api/organisation")).body.organisation.boilerplate).toMatch(
      /1999/,
    );
  });

  it("validates fields and refuses logos hosted elsewhere", async () => {
    const { cookie } = await makePublisher();
    const res = await as(cookie).patch("/api/organisation", {
      name: "X",
      contactEmail: "not-an-email",
      boilerplate: "b".repeat(601),
    });
    expect(Object.keys(res.body.error.fields).sort()).toEqual([
      "boilerplate",
      "contactEmail",
      "name",
    ]);
    const logo = await as(cookie).patch("/api/organisation", {
      name: "Kiwi Widgets",
      logoUrl: "https://evil.example.com/logo.png",
    });
    expect(logo.body.error.fields).toEqual({
      logoUrl: "Upload the logo through The Press Release",
    });
  });
});

describe("image upload (TRD 9)", () => {
  // Smallest valid PNG (1 x 1 pixel).
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  );

  it("checks the file and stores it in the organisation's folder", async () => {
    const { cookie, organisation } = await makePublisher();
    const upload = vi.spyOn(imageStore, "upload").mockResolvedValue({
      url: `${imagePrefix()}v1/x.png`,
      publicId: "x",
      width: 1,
      height: 1,
    });
    const res = await request(app)
      .post("/api/uploads/image")
      .set("Cookie", cookie)
      .attach("file", png, { filename: "x.png", contentType: "image/png" });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ url: `${imagePrefix()}v1/x.png`, width: 1 });
    expect(upload).toHaveBeenCalledWith(
      expect.any(Buffer),
      "image/png",
      `the-press-release/organisations/${organisation.id}`,
    );
  });

  it("rejects files that are not really images, wrong types and missing files", async () => {
    const { cookie } = await makePublisher();
    const upload = vi.spyOn(imageStore, "upload");
    const fake = await request(app)
      .post("/api/uploads/image")
      .set("Cookie", cookie)
      .attach("file", Buffer.from("<svg onload=alert(1)>"), {
        filename: "x.png",
        contentType: "image/png",
      });
    expect(fake.status).toBe(400);
    expect(fake.body.error.fields.file).toMatch(/JPG, PNG or WebP/);
    const mismatch = await request(app)
      .post("/api/uploads/image")
      .set("Cookie", cookie)
      .attach("file", png, { filename: "x.jpg", contentType: "image/jpeg" });
    expect(mismatch.status).toBe(400);
    const none = await request(app).post("/api/uploads/image").set("Cookie", cookie);
    expect(none.status).toBe(400);
    expect(upload).not.toHaveBeenCalled();
  });

  it("rejects files over 5 MB", async () => {
    const { cookie } = await makePublisher();
    const big = Buffer.concat([png, Buffer.alloc(5 * 1024 * 1024)]);
    const res = await request(app)
      .post("/api/uploads/image")
      .set("Cookie", cookie)
      .attach("file", big, { filename: "big.png", contentType: "image/png" });
    expect(res.status).toBe(413);
    expect(res.body.error.fields.file).toMatch(/5 MB/);
  });
});
