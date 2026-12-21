import { expect, test, type Page } from "@playwright/test";
import { auditPage, loginAs, viewports } from "./helpers";

// UI audit (TRD 15 accessibility scan plus layout checks) at 360, 390, 768 and 1280 px.
// Screenshots go to test-results/ui/ for review. Run with UI_PAGES=name1,name2 to limit it.

type Role = "visitor" | "reader" | "publisher" | "admin";
type AuditTarget = {
  name: string;
  path: string | (() => string);
  as: Role;
  /** Runs after each load, before the checks (e.g. put the cursor in a table). */
  after?: (page: Page) => Promise<void>;
};

const state: { draftRef?: string; reviewRef?: string; path?: string; tableRef?: string } = {};

/** A draft body with a wide table (8 columns, long text) to check scrolling at 360 px. */
const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
const tableBody = {
  type: "doc",
  content: [
    p("Results by region for the last year."),
    {
      type: "table",
      attrs: { caption: "Apprentices trained by region and year" },
      content: [
        {
          type: "tableRow",
          content: Array.from({ length: 8 }, (_, i) => ({
            type: "tableHeader",
            content: [p(i === 0 ? "Region" : `Year ${2018 + i}`)],
          })),
        },
        ...["Waikato", "Canterbury", "Manawatū-Whanganui"].map((region) => ({
          type: "tableRow",
          content: Array.from({ length: 8 }, (_, i) => ({
            type: "tableCell",
            content: [p(i === 0 ? region : String(10 + i * 3))],
          })),
        })),
      ],
    },
  ],
};

const targets: AuditTarget[] = [
  { name: "home", path: "/", as: "visitor" },
  { name: "login", path: "/login", as: "visitor" },
  { name: "register", path: "/register", as: "visitor" },
  { name: "login-required", path: "/login?next=%2Fshortlist", as: "visitor" },
  { name: "publisher-login", path: "/publisher/login", as: "visitor" },
  { name: "publisher-register", path: "/publisher/register", as: "visitor" },
  { name: "admin-login", path: "/admin/login", as: "visitor" },
  { name: "forgot-password-publisher", path: "/forgot-password?portal=publisher", as: "visitor" },
  { name: "forgot-password", path: "/forgot-password", as: "visitor" },
  { name: "reset-password", path: "/reset-password?token=x", as: "visitor" },
  { name: "not-found", path: "/no-such-page", as: "visitor" },
  { name: "archive", path: "/releases", as: "visitor" },
  { name: "archive-empty", path: "/releases?q=zzzz-nothing-matches", as: "visitor" },
  { name: "release", path: () => state.path!, as: "visitor" },
  { name: "release-missing", path: "/releases/no-such-org/no-such-release", as: "visitor" },
  { name: "contact", path: "/contact", as: "visitor" },
  { name: "how-it-works", path: "/how-it-works", as: "visitor" },
  { name: "why-us", path: "/why-us", as: "visitor" },
  { name: "faqs", path: "/faqs", as: "visitor" },
  { name: "pricing", path: "/pricing", as: "visitor" },
  { name: "editorial-guidelines", path: "/editorial-guidelines", as: "visitor" },
  { name: "about", path: "/about", as: "visitor" },
  { name: "terms", path: "/terms", as: "visitor" },
  { name: "privacy", path: "/privacy", as: "visitor" },
  { name: "verify-email", path: "/verify-email?token=invalid", as: "visitor" },
  { name: "archive-page-2", path: "/releases?page=2", as: "visitor" },
  { name: "account-reader", path: "/account", as: "reader" },
  { name: "account-publisher", path: "/account", as: "publisher" },
  { name: "account-admin", path: "/account", as: "admin" },
  { name: "shortlist-reader", path: "/shortlist", as: "reader" },
  { name: "release-reader", path: () => state.path!, as: "reader" },
  { name: "dashboard", path: "/dashboard", as: "publisher" },
  { name: "organisation", path: "/dashboard/organisation", as: "publisher" },
  { name: "release-new", path: "/dashboard/releases/new", as: "publisher" },
  {
    name: "release-edit",
    path: () => `/dashboard/releases/${state.draftRef}/edit`,
    as: "publisher",
  },
  {
    name: "release-edit-table",
    path: () => `/dashboard/releases/${state.tableRef}/edit`,
    as: "publisher",
    after: async (page) => {
      await page.locator(".ProseMirror td").first().click();
      await expect(page.getByRole("toolbar", { name: "Table" })).toBeVisible();
    },
  },
  { name: "admin-overview", path: "/admin/overview", as: "admin" },
  { name: "admin-queue", path: "/admin", as: "admin" },
  { name: "admin-published", path: "/admin?status=PUBLISHED", as: "admin" },
  { name: "admin-organisations", path: "/admin/organisations?status=all", as: "admin" },
  { name: "admin-review", path: () => `/admin/releases/${state.reviewRef}`, as: "admin" },
  // The table as readers see it (ReleaseArticle), in its scroll region.
  { name: "admin-review-table", path: () => `/admin/releases/${state.tableRef}`, as: "admin" },
];

const only = process.env.UI_PAGES?.split(",");

for (const t of targets.filter((x) => !only || only.includes(x.name))) {
  test(`UI audit: ${t.name}`, async ({ page }) => {
    if (t.as !== "visitor") await loginAs(page, t.as);
    if (t.name === "release-edit" && !state.draftRef) {
      const tax = await (await page.request.get("/api/public/taxonomy")).json();
      const res = await page.request.post("/api/releases", {
        data: {
          title: "A very long release title that goes on and on to test wrapping in the layout",
          summary: "",
          industryId: tax.industries[0].id,
          regionId: tax.regions[0].id,
        },
      });
      expect(res.ok(), `create draft: ${res.status()} ${await res.text()}`).toBeTruthy();
      state.draftRef = (await res.json()).release.ref;
    }
    if (t.name === "release-edit-table" && !state.tableRef) {
      const tax = await (await page.request.get("/api/public/taxonomy")).json();
      const res = await page.request.post("/api/releases", {
        data: {
          title: "A release with a wide table of results",
          summary: "",
          industryId: tax.industries[0].id,
          regionId: tax.regions[0].id,
          bodyJson: tableBody,
        },
      });
      expect(res.ok(), `create table draft: ${res.status()} ${await res.text()}`).toBeTruthy();
      state.tableRef = (await res.json()).release.ref;
    }
    if (t.name === "admin-review-table")
      test.skip(!state.tableRef, "run with release-edit-table first");
    if (
      t.name.startsWith("release") &&
      !t.name.includes("table") &&
      !t.name.includes("edit") &&
      !t.name.includes("new") &&
      !state.path
    ) {
      const list = await (await page.request.get("/api/public/releases?pageSize=1")).json();
      const first = list.items?.[0];
      state.path = first ? `/releases/${first.organisation.slug}/${first.slug}` : undefined;
      test.skip(!state.path, "no published releases yet");
    }
    if (t.name === "admin-review" && !state.reviewRef) {
      // Any release the admin can see: pending first, then published, then rejected.
      for (const status of ["PENDING", "PUBLISHED", "REJECTED", "WITHDRAWN"]) {
        const list = await (await page.request.get(`/api/admin/releases?status=${status}`)).json();
        if (list.items?.length) {
          state.reviewRef = list.items[0].ref;
          break;
        }
      }
      test.skip(!state.reviewRef, "no releases to review yet");
    }
    if (t.name === "shortlist-reader") {
      // Save one release so the list is not empty.
      const list = await (await page.request.get("/api/public/releases?pageSize=1")).json();
      if (list.items?.[0]) await page.request.put(`/api/me/shortlist/${list.items[0].id}`);
    }
    const path = typeof t.path === "function" ? t.path() : t.path;
    const problems: string[] = [];
    for (const width of viewports) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      if (t.after) await t.after(page);
      const { smallTargets, serious } = await auditPage(page, t.name, width);
      if (smallTargets.length) console.log(`[${t.name} @${width}] small targets:`, smallTargets);
      problems.push(...serious.map((s) => `@${width} ${s}`));
    }
    expect(problems, "serious or critical accessibility issues").toEqual([]);
  });
}
