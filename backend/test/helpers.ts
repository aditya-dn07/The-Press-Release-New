import request from "supertest";
import { vi } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { syncAdminAccount } from "../src/services/admin-account.js";
import { signSession } from "../src/services/auth.service.js";
import { emailTransport, type Email } from "../src/services/email.service.js";

export const app = createApp();
export { prisma };

export const PASSWORD = "correct-horse-battery";
export const ORIGIN = process.env.FRONTEND_URL ?? "http://localhost:3000";

/** The admin from backend/.env, as every backend start creates it (PRD 3). */
export const adminSettings = () => ({
  email: process.env.ADMIN_EMAIL ?? "",
  password: process.env.ADMIN_PASSWORD ?? "",
});

/**
 * Deletes all users and everything that hangs off them, then re-creates the .env admin with the
 * same function the backend runs on start, so the admin login always works after a test run.
 * Taxonomy rows are kept.
 */
export async function resetDb() {
  await wipeUsers();
  await syncAdminAccount(prisma, adminSettings());
}

/** Deletes every user, the admin included. Only for tests of the admin sync itself. */
export async function wipeUsers() {
  await prisma.$transaction([
    prisma.emailToken.deleteMany(),
    prisma.shortlist.deleteMany(),
    prisma.releaseReview.deleteMany(),
    prisma.release.deleteMany(),
    prisma.organisation.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

/** Captures emails instead of printing them. Call in beforeEach; read `outbox`. */
export function captureEmails() {
  const outbox: Email[] = [];
  vi.spyOn(emailTransport, "send").mockImplementation(async (email) => {
    outbox.push(email);
  });
  return outbox;
}

/** Pulls the ?token= value out of the last email's text. */
export function tokenFrom(email: Email | undefined): string {
  const match = email?.text.match(/token=([A-Za-z0-9_-]+)/);
  if (!match) throw new Error("No token link in email");
  return match[1];
}

export const agent = () => request.agent(app);

export async function registerReader(
  a = agent(),
  overrides: Partial<{ email: string; name: string; password: string }> = {},
) {
  const res = await a.post("/api/auth/register").send({
    role: "READER",
    name: "Rita Reader",
    email: "rita@example.com",
    password: PASSWORD,
    ...overrides,
  });
  return { agent: a, res };
}

export async function registerPublisher(a = agent(), email = "paul@example.com") {
  const res = await a.post("/api/auth/register").send({
    role: "PUBLISHER",
    name: "Paul Publisher",
    email,
    password: PASSWORD,
    organisationName: "Kiwi Widgets Ltd",
    organisationWebsite: "kiwiwidgets.co.nz",
  });
  return { agent: a, res };
}

/**
 * Creates a publisher and organisation directly in the database (no bcrypt, no email), and
 * returns a session cookie for it. Much faster than registering through the API.
 */
export async function makePublisher(
  opts: {
    email?: string;
    emailVerified?: boolean;
    orgStatus?: "PENDING" | "VERIFIED" | "SUSPENDED";
  } = {},
) {
  const email = opts.email ?? `pub-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: "not-used-in-these-tests",
      name: "Test Publisher",
      role: "PUBLISHER",
      emailVerifiedAt: opts.emailVerified === false ? null : new Date(),
      organisation: {
        create: {
          name: `Org ${email}`,
          slug: `org-${crypto.randomUUID().slice(0, 8)}`,
          status: opts.orgStatus ?? "VERIFIED",
        },
      },
    },
    include: { organisation: true },
  });
  return { user, organisation: user.organisation!, cookie: `tpr_session=${signSession(user.id)}` };
}

export async function makeUser(role: "READER" | "ADMIN") {
  const user = await prisma.user.create({
    data: {
      email: `${role.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}@example.com`,
      passwordHash: "not-used-in-these-tests",
      name: `Test ${role}`,
      role,
      emailVerifiedAt: new Date(),
    },
  });
  return { user, cookie: `tpr_session=${signSession(user.id)}` };
}

export async function taxonomyIds() {
  const industry = await prisma.industry.findFirstOrThrow({ orderBy: { sortOrder: "asc" } });
  const region = await prisma.region.findFirstOrThrow({ orderBy: { sortOrder: "asc" } });
  return { industryId: industry.id, regionId: region.id };
}

export const imagePrefix = () =>
  `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`;

const sentence = "The new widget factory in Hamilton will open its doors to the public next spring";

/** A body that passes every submit rule: heading, formatting, list, link and an image. */
export function validBody(words = 60) {
  const text = Array.from({ length: Math.ceil(words / 15) }, () => sentence).join(". ");
  return {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Opening day" }] },
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Big news. ", marks: [{ type: "bold" }] },
          { type: "text", text },
          {
            type: "text",
            text: " See our site",
            marks: [{ type: "link", attrs: { href: "https://example.co.nz" } }],
          },
        ],
      },
      {
        type: "bulletList",
        content: [
          {
            type: "listItem",
            content: [{ type: "paragraph", content: [{ type: "text", text: "Jobs" }] }],
          },
        ],
      },
      {
        type: "image",
        attrs: { src: `${imagePrefix()}v1/factory.jpg`, alt: "The factory", caption: "Opening" },
      },
      { type: "horizontalRule" },
    ],
  };
}

export async function completeRelease(overrides: Record<string, unknown> = {}) {
  return {
    title: "Kiwi Widgets opens a new factory",
    summary: "Kiwi Widgets Ltd will open a new factory in Hamilton next spring, creating 120 jobs.",
    bodyJson: validBody(),
    ...(await taxonomyIds()),
    city: "Hamilton",
    contactName: "Paula Press",
    contactEmail: "media@kiwiwidgets.co.nz",
    ...overrides,
  };
}
