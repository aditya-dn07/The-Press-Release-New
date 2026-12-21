import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  codeFromRef,
  publicReleasePath,
  randomCode,
  releaseRef,
  releaseSlugBase,
  slugify,
} from "../src/services/slug.js";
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

// Change 3: readable URLs. /releases/{organisation-slug}/{title-slug}; dashboard and admin URLs
// use "{title-slug}-{code}".

describe("release slugs from titles", () => {
  it("lowercases, removes accents and joins words with hyphens", () => {
    expect(releaseSlugBase("Kiwi Widgets Opens A New Factory!")).toBe(
      "kiwi-widgets-opens-a-new-factory",
    );
    expect(releaseSlugBase("Māori-led café wins award in Whangārei")).toBe(
      "maori-led-cafe-wins-award-in-whangarei",
    );
  });

  it("handles letters that are not simple accents", () => {
    expect(slugify("Straße Ærø Łódź Œuvre")).toBe("strasse-aero-lodz-oeuvre");
    expect(releaseSlugBase("Ça va? Señor Müller's naïve façade")).toBe(
      "ca-va-senor-mullers-naive-facade",
    );
  });

  it("falls back to 'release' when the title has no Latin letters or digits", () => {
    expect(releaseSlugBase("新闻发布 — 东京")).toBe("release");
    expect(releaseSlugBase("Новости 2026")).toBe("2026");
  });

  it("keeps at most 60 characters, cut at a word boundary", () => {
    const title =
      "Regional council announces a long term plan for water infrastructure across the whole district";
    const slug = releaseSlugBase(title);
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug).toBe("regional-council-announces-a-long-term-plan-for-water");
    expect(title.toLowerCase().replace(/ /g, "-").startsWith(slug)).toBe(true);
    // One very long word cannot be cut at a boundary, so it is cut at 60.
    expect(releaseSlugBase("a".repeat(80))).toHaveLength(60);
    // Exactly 60 stays whole.
    const sixty = `${"abcd-".repeat(11)}abcde`;
    expect(sixty).toHaveLength(60);
    expect(releaseSlugBase(sixty)).toBe(sixty);
  });
});

describe("release codes", () => {
  it("are 8 characters from a readable alphabet", () => {
    for (let i = 0; i < 50; i++) expect(randomCode()).toMatch(/^[a-hjkmnp-z2-9]{8}$/);
  });

  it("are read from the end of a reference, whatever the title part says", () => {
    expect(codeFromRef("solar-workshop-opens-ab3k9mtp")).toBe("ab3k9mtp");
    expect(codeFromRef("an-old-title-ab3k9mtp")).toBe("ab3k9mtp");
    expect(codeFromRef("ab3k9mtp")).toBe("ab3k9mtp");
    expect(codeFromRef("no-code-here")).toBeNull();
    expect(codeFromRef("3f2504e0-4f89-11d3-9a0c-0305e82c3301")).toBeNull();
    expect(releaseRef("Solar Workshop Opens!", "ab3k9mtp")).toBe("solar-workshop-opens-ab3k9mtp");
    expect(publicReleasePath("kiwi-ltd", "big-news")).toBe("/releases/kiwi-ltd/big-news");
  });
});

describe("slugs and codes in the database", () => {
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

  const as = (cookie: string) => ({
    get: (path: string) => request(app).get(path).set("Cookie", cookie),
    post: (path: string, body?: object) =>
      request(app).post(path).set("Cookie", cookie).set("Origin", ORIGIN).send(body),
    patch: (path: string, body?: object) =>
      request(app).patch(path).set("Cookie", cookie).set("Origin", ORIGIN).send(body),
  });

  async function publish(
    pub: Awaited<ReturnType<typeof makePublisher>>,
    admin: { cookie: string },
    title: string,
  ) {
    const created = await as(pub.cookie).post("/api/releases", await completeRelease({ title }));
    const { id, code } = created.body.release;
    await as(pub.cookie).post(`/api/releases/${id}/submit`, { declaration: true });
    const approved = await as(admin.cookie).post(`/api/admin/releases/${id}/approve`);
    expect(approved.status).toBe(200);
    return { id: id as string, code: code as string, slug: approved.body.release.slug as string };
  }

  it("adds -2, -3 when the same organisation reuses a title", async () => {
    const pub = await makePublisher();
    const admin = await makeUser("ADMIN");
    const title = "Kiwi Widgets opens a new factory";
    const one = await publish(pub, admin, title);
    const two = await publish(pub, admin, title);
    const three = await publish(pub, admin, title);
    expect([one.slug, two.slug, three.slug]).toEqual([
      "kiwi-widgets-opens-a-new-factory",
      "kiwi-widgets-opens-a-new-factory-2",
      "kiwi-widgets-opens-a-new-factory-3",
    ]);
    for (const r of [one, two, three]) {
      const page = await request(app).get(
        `/api/public/releases/${pub.organisation.slug}/${r.slug}`,
      );
      expect(page.status).toBe(200);
    }
  });

  it("makes long and non-English titles into short readable slugs", async () => {
    const pub = await makePublisher();
    const admin = await makeUser("ADMIN");
    const r = await publish(
      pub,
      admin,
      "Whānau-led kōhanga reo in Ōtautahi celebrates ten years of growing confident young speakers",
    );
    expect(r.slug).toBe("whanau-led-kohanga-reo-in-otautahi-celebrates-ten-years-of");
    expect(r.slug.length).toBeLessThanOrEqual(60);
    expect(outbox.at(-1)?.text).toContain(`/releases/${pub.organisation.slug}/${r.slug}`);
  });

  it("never changes the slug after first publication, even when unpublished", async () => {
    const pub = await makePublisher();
    const admin = await makeUser("ADMIN");
    const r = await publish(pub, admin, "Kiwi Widgets opens a new factory");
    await prisma.release.update({ where: { id: r.id }, data: { title: "A completely new title" } });
    await as(admin.cookie).post(`/api/admin/releases/${r.id}/unpublish`, {
      reason: "Unpublished for a correction requested by the publisher.",
    });
    const row = await prisma.release.findUniqueOrThrow({ where: { id: r.id } });
    expect(row.slug).toBe(r.slug);
  });

  it("keeps the organisation slug when the organisation is renamed", async () => {
    const pub = await makePublisher();
    const before = pub.organisation.slug;
    const res = await as(pub.cookie).patch("/api/organisation", { name: "A brand new name" });
    expect(res.status).toBe(200);
    expect(res.body.organisation.slug).toBe(before);
  });

  it("finds a release by '{title}-{code}' in the dashboard and admin APIs, even with a stale title", async () => {
    const pub = await makePublisher();
    const admin = await makeUser("ADMIN");
    const created = await as(pub.cookie).post("/api/releases", await completeRelease());
    const { id, code } = created.body.release;
    for (const ref of [`kiwi-widgets-opens-a-new-factory-${code}`, `old-title-${code}`, code]) {
      const own = await as(pub.cookie).get(`/api/releases/${ref}`);
      expect(own.status, ref).toBe(200);
      expect(own.body.release.id).toBe(id);
      const adm = await as(admin.cookie).get(`/api/admin/releases/${ref}`);
      expect(adm.status, ref).toBe(200);
    }
    const saved = await as(pub.cookie).patch(
      `/api/releases/stale-${code}`,
      await completeRelease({ title: "Kiwi Widgets renames its factory" }),
    );
    expect(saved.status).toBe(200);
    expect((await as(pub.cookie).get("/api/releases/no-code-at-all")).status).toBe(404);
    expect((await as(pub.cookie).get("/api/releases/title-zzzzzzzz")).status).toBe(404);
  });

  it("keeps another organisation's release hidden by its code (404)", async () => {
    const owner = await makePublisher();
    const other = await makePublisher();
    const created = await as(owner.cookie).post("/api/releases", await completeRelease());
    const res = await as(other.cookie).get(`/api/releases/anything-${created.body.release.code}`);
    expect(res.status).toBe(404);
  });

  it("finds where an old single-slug address lives now, for the 301", async () => {
    const pub = await makePublisher();
    const admin = await makeUser("ADMIN");
    const r = await publish(pub, admin, "Kiwi Widgets opens a new factory");
    await prisma.release.update({
      where: { id: r.id },
      data: { legacySlug: "kiwi-widgets-opens-a-new-factory-before-the-change" },
    });
    const res = await request(app).get(
      "/api/public/legacy-releases/kiwi-widgets-opens-a-new-factory-before-the-change",
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ organisationSlug: pub.organisation.slug, slug: r.slug });
    expect((await request(app).get("/api/public/legacy-releases/unknown")).status).toBe(404);

    // A legacy address of a release that is no longer public is not revealed.
    await as(admin.cookie).post(`/api/admin/releases/${r.id}/unpublish`, {
      reason: "Unpublished for a correction requested by the publisher.",
    });
    const gone = await request(app).get(
      "/api/public/legacy-releases/kiwi-widgets-opens-a-new-factory-before-the-change",
    );
    expect(gone.status).toBe(404);
  });

  it("allows the same slug in two organisations, each at its own address", async () => {
    const admin = await makeUser("ADMIN");
    const a = await makePublisher();
    const b = await makePublisher();
    const ra = await publish(a, admin, "Annual report published");
    const rb = await publish(b, admin, "Annual report published");
    expect(ra.slug).toBe(rb.slug);
    const pageA = await request(app).get(`/api/public/releases/${a.organisation.slug}/${ra.slug}`);
    const pageB = await request(app).get(`/api/public/releases/${b.organisation.slug}/${rb.slug}`);
    expect(pageA.body.release.organisation.slug).toBe(a.organisation.slug);
    expect(pageB.body.release.organisation.slug).toBe(b.organisation.slug);
    expect(
      (await request(app).get(`/api/public/releases/${a.organisation.slug}/no-such-slug`)).status,
    ).toBe(404);
  });
});
