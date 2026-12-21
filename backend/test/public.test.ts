import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../src/config/env.js";
import type { ReleaseStatus } from "../src/generated/prisma/client.js";
import type { Email } from "../src/services/email.service.js";
import { startOfDayInZone } from "../src/services/public.service.js";
import { ORIGIN, app, captureEmails, makePublisher, prisma, resetDb } from "./helpers.js";

// Public reading (FR-10 to FR-15, TRD 6 and 11). Releases are created directly in the database:
// these tests are about what the public routes show, not how releases get there.

let n = 0;
async function release(
  organisationId: string,
  data: Partial<{
    title: string;
    summary: string;
    bodyText: string;
    status: ReleaseStatus;
    isDemo: boolean;
    featured: boolean;
    publishedAt: Date;
    industry: string;
    region: string;
  }> = {},
) {
  n += 1;
  const industry = await prisma.industry.findUniqueOrThrow({
    where: { slug: data.industry ?? "technology-and-software" },
  });
  const region = await prisma.region.findFirstOrThrow({
    where: { slug: data.region ?? "auckland" },
  });
  const title = data.title ?? `Public release number ${n}`;
  return prisma.release.create({
    data: {
      organisationId,
      slug: `public-release-${n}-${crypto.randomUUID().slice(0, 6)}`,
      status: data.status ?? "PUBLISHED",
      title,
      summary: data.summary ?? "A summary that is long enough for a release card to show.",
      bodyJson: { type: "doc", content: [] },
      bodyHtml: "<p>Body</p>",
      bodyText: data.bodyText ?? "Body text",
      wordCount: 2,
      contactName: "Media",
      contactEmail: "media@example.com",
      industryId: industry.id,
      regionId: region.id,
      isDemo: data.isDemo ?? false,
      featured: data.featured ?? false,
      featuredAt: data.featured ? new Date() : null,
      publishedAt:
        data.publishedAt ?? ((data.status ?? "PUBLISHED") === "PUBLISHED" ? new Date() : null),
    },
    include: { organisation: { select: { slug: true } } },
  });
}

/** GET the public page of a release: /api/public/releases/{organisation}/{slug}. */
const page = (r: { slug: string | null; organisation: { slug: string } }) =>
  request(app).get(`/api/public/releases/${r.organisation.slug}/${r.slug}`);

const list = (query = "") => request(app).get(`/api/public/releases${query}`);
const titles = (res: request.Response) => res.body.items.map((i: { title: string }) => i.title);

let savedDemo: boolean;
beforeAll(() => {
  savedDemo = env.SHOW_DEMO_CONTENT;
});

beforeEach(async () => {
  vi.restoreAllMocks();
  env.SHOW_DEMO_CONTENT = false;
  await resetDb();
});

afterAll(async () => {
  env.SHOW_DEMO_CONTENT = savedDemo;
  await resetDb();
  await prisma.$disconnect();
});

describe("publicReleaseWhere (TRD 6)", () => {
  it("never returns unpublished, suspended or pending organisations', or hidden demo releases", async () => {
    const ok = await makePublisher();
    const pending = await makePublisher({ orgStatus: "PENDING" });
    const suspended = await makePublisher({ orgStatus: "SUSPENDED" });
    const visible = await release(ok.organisation.id, { title: "Visible release" });
    for (const status of ["DRAFT", "PENDING", "REJECTED", "WITHDRAWN"] as const)
      await release(ok.organisation.id, { status, title: `Hidden ${status}` });
    await release(pending.organisation.id, { title: "Hidden pending org" });
    const fromSuspended = await release(suspended.organisation.id, { title: "Hidden suspended" });
    const demo = await release(ok.organisation.id, { title: "Demo release", isDemo: true });
    await release(ok.organisation.id, {
      title: "Hidden featured draft",
      status: "DRAFT",
      featured: true,
    });

    const res = await list();
    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(["Visible release"]);
    expect(res.body).toMatchObject({ page: 1, pageSize: 12, total: 1, totalPages: 1 });

    // The same rule applies to the release page, featured list and sitemap.
    expect((await page(visible)).status).toBe(200);
    expect((await page(fromSuspended)).status).toBe(404);
    expect((await page(demo)).status).toBe(404);
    expect((await request(app).get("/api/public/featured")).body.items).toEqual([]);
    const sitemap = await request(app).get("/api/public/sitemap");
    expect(sitemap.body.releases.map((r: { slug: string }) => r.slug)).toEqual([visible.slug]);

    // With SHOW_DEMO_CONTENT=true demo releases appear (but stay out of the sitemap).
    env.SHOW_DEMO_CONTENT = true;
    expect(titles(await list())).toContain("Demo release");
    expect((await page(demo)).body.release.isDemo).toBe(true);
    expect((await request(app).get("/api/public/sitemap")).body.releases).toHaveLength(1);
  });

  it("hides a release as soon as its organisation is suspended", async () => {
    const pub = await makePublisher();
    const r = await release(pub.organisation.id);
    expect((await page(r)).status).toBe(200);
    await prisma.organisation.update({
      where: { id: pub.organisation.id },
      data: { status: "SUSPENDED" },
    });
    expect((await page(r)).status).toBe(404);
  });
});

describe("archive search and filters (FR-11, TRD 11)", () => {
  it("searches title, summary and body text, case-insensitively", async () => {
    const pub = await makePublisher();
    const org = pub.organisation.id;
    await release(org, { title: "Solar farm opens in Waikato" });
    await release(org, {
      title: "Other one",
      summary: "A new SOLAR battery plant is announced today.",
    });
    await release(org, { title: "Third", bodyText: "Mentions solar panels deep in the body." });
    await release(org, { title: "Unrelated news about trains" });
    const res = await list("?q=Solar");
    expect(res.body.total).toBe(3);
    expect(titles(res)).not.toContain("Unrelated news about trains");
  });

  it("filters by industry and region slugs and sorts newest or oldest", async () => {
    const pub = await makePublisher();
    const org = pub.organisation.id;
    const day = 24 * 3600 * 1000;
    await release(org, { title: "Old tech", publishedAt: new Date(Date.now() - 3 * day) });
    await release(org, { title: "New tech", publishedAt: new Date(Date.now() - day) });
    await release(org, {
      title: "Health in Otago",
      industry: "health-and-wellbeing",
      region: "otago",
    });
    expect(titles(await list("?industry=technology-and-software"))).toEqual([
      "New tech",
      "Old tech",
    ]);
    expect(titles(await list("?industry=technology-and-software&sort=oldest"))).toEqual([
      "Old tech",
      "New tech",
    ]);
    expect(titles(await list("?region=otago"))).toEqual(["Health in Otago"]);
    expect(titles(await list("?region=otago&industry=technology-and-software"))).toEqual([]);
    expect((await list("?region=Bad%20Slug!")).status).toBe(400);
  });

  it("applies from and to as whole days in the site timezone", async () => {
    const pub = await makePublisher();
    const org = pub.organisation.id;
    // 1 March 2026 00:30 in Auckland (NZDT, UTC+13) is 28 February 11:30 UTC.
    await release(org, {
      title: "Just after midnight",
      publishedAt: new Date("2026-02-28T11:30:00Z"),
    });
    // 28 February 2026 23:30 in Auckland.
    await release(org, {
      title: "Just before midnight",
      publishedAt: new Date("2026-02-28T10:30:00Z"),
    });
    expect(titles(await list("?from=2026-03-01"))).toEqual(["Just after midnight"]);
    expect(titles(await list("?to=2026-02-28"))).toEqual(["Just before midnight"]);
    expect(titles(await list("?from=2026-02-28&to=2026-02-28"))).toEqual(["Just before midnight"]);
    expect((await list("?from=2026-03-02&to=2026-03-01")).status).toBe(400);
    expect((await list("?from=31-12-2026")).status).toBe(400);
    expect(startOfDayInZone("2026-07-01").toISOString()).toBe("2026-06-30T12:00:00.000Z"); // NZST
    expect(startOfDayInZone("2026-01-01").toISOString()).toBe("2025-12-31T11:00:00.000Z"); // NZDT
  });

  it("paginates 12 per page by default and caps pageSize at 50", async () => {
    const pub = await makePublisher();
    for (let i = 0; i < 14; i++)
      await release(pub.organisation.id, { publishedAt: new Date(Date.now() - i * 60_000) });
    const first = await list();
    expect(first.body.items).toHaveLength(12);
    expect(first.body).toMatchObject({ total: 14, totalPages: 2, page: 1 });
    const second = await list("?page=2");
    expect(second.body.items).toHaveLength(2);
    expect((await list("?pageSize=500")).body.pageSize).toBe(50);
    expect((await list("?page=abc")).body.page).toBe(1);
    // Card fields (FR-11).
    expect(first.body.items[0]).toEqual({
      id: expect.any(String),
      slug: expect.any(String),
      title: expect.any(String),
      summary: expect.any(String),
      coverImageUrl: null,
      coverImageAlt: null,
      publishedAt: expect.any(String),
      isDemo: false,
      city: null,
      industry: { name: "Technology and Software", slug: "technology-and-software" },
      region: { name: "Auckland", slug: "auckland" },
      organisation: { name: expect.any(String), slug: expect.any(String) },
    });
  });
});

describe("release page and featured (FR-12, FR-44)", () => {
  it("returns the article with organisation and up to three related releases of the same industry", async () => {
    const pub = await makePublisher();
    const org = pub.organisation.id;
    const main = await release(org, { title: "Main release" });
    for (let i = 0; i < 4; i++) await release(org, { title: `Related ${i}` });
    await release(org, { title: "Other industry", industry: "education" });
    await release(org, { title: "Related but draft", status: "DRAFT" });
    const res = await page(main);
    expect(res.status).toBe(200);
    expect(res.body.release).toMatchObject({
      title: "Main release",
      bodyHtml: "<p>Body</p>",
      organisation: { name: expect.any(String), logoUrl: null, website: null },
    });
    expect(res.body.release.bodyText).toBeUndefined();
    expect(res.body.related).toHaveLength(3);
    for (const r of res.body.related) {
      expect(r.title).toMatch(/^Related \d$/);
      expect(r.industry.slug).toBe("technology-and-software");
    }
    expect(
      (await request(app).get("/api/public/releases/no-such-org/no-such-release")).status,
    ).toBe(404);
  });

  it("lists featured published releases only", async () => {
    const pub = await makePublisher();
    await release(pub.organisation.id, { title: "Featured one", featured: true });
    await release(pub.organisation.id, { title: "Not featured" });
    const res = await request(app).get("/api/public/featured");
    expect(res.body.items.map((i: { title: string }) => i.title)).toEqual(["Featured one"]);
  });
});

describe("contact form (FR-15, FR-46)", () => {
  let outbox: Email[];
  beforeEach(() => {
    outbox = captureEmails();
  });
  const send = (body: object) => request(app).post("/api/contact").set("Origin", ORIGIN).send(body);
  const message = {
    name: "Sam Sender",
    email: "Sam@Example.com",
    subject: "A question",
    message: "Hello, I would like to know more about publishing.",
  };

  it("emails the site owner with the sender as reply-to and stores nothing", async () => {
    const res = await send({ ...message, website: "" });
    expect(res.status).toBe(200);
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({
      to: { email: env.CONTACT_RECIPIENT },
      replyTo: { email: "sam@example.com", name: "Sam Sender" },
      subject: "Contact form: A question",
    });
    expect(outbox[0].text).toContain("I would like to know more");
  });

  it("pretends to succeed but sends nothing when the honeypot is filled", async () => {
    const res = await send({ ...message, website: "http://spam.example" });
    expect(res.status).toBe(200);
    expect(outbox).toHaveLength(0);
  });

  it("validates every field", async () => {
    const res = await send({ name: "", email: "nope", subject: "", message: "short" });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual([
      "email",
      "message",
      "name",
      "subject",
    ]);
    expect(outbox).toHaveLength(0);
  });

  it("says so when the email cannot be sent", async () => {
    vi.restoreAllMocks();
    const { emailTransport } = await import("../src/services/email.service.js");
    vi.spyOn(emailTransport, "send").mockRejectedValue(new Error("provider down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await send(message);
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe("EMAIL_FAILED");
  });
});

describe("taxonomy with industry counts (Change 6)", () => {
  it("counts public releases per industry, ignoring drafts and hidden ones", async () => {
    const pub = await makePublisher();
    await release(pub.organisation.id, { industry: "education" });
    await release(pub.organisation.id, { industry: "education" });
    await release(pub.organisation.id, { industry: "education", status: "DRAFT" });
    await release(pub.organisation.id, { industry: "manufacturing", status: "WITHDRAWN" });
    const res = await request(app).get("/api/public/taxonomy");
    expect(res.status).toBe(200);
    const count = (slug: string) =>
      res.body.industries.find((i: { slug: string }) => i.slug === slug)?.count;
    expect(count("education")).toBe(2);
    expect(count("manufacturing")).toBe(0);
    expect(res.body.industries[0]).toEqual({
      id: expect.any(String),
      name: expect.any(String),
      slug: expect.any(String),
      count: expect.any(Number),
    });
    expect(res.body.regions[0]).not.toHaveProperty("count");
  });
});
