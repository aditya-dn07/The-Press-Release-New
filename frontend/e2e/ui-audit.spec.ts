import { expect, test } from "@playwright/test";
import { auditPage, loginAs, viewports } from "./helpers";

// UI audit (TRD 15 accessibility scan plus layout checks) at 360, 390, 768 and 1280 px.
// Screenshots go to test-results/ui/ for review. Run with UI_PAGES=name1,name2 to limit it.

type Role = "visitor" | "reader" | "publisher" | "admin";
type AuditTarget = { name: string; path: string | (() => string); as: Role };

const state: { draftId?: string; reviewId?: string; slug?: string } = {};

const targets: AuditTarget[] = [
  { name: "home", path: "/", as: "visitor" },
  { name: "login", path: "/login", as: "visitor" },
  { name: "register", path: "/register", as: "visitor" },
  { name: "forgot-password", path: "/forgot-password", as: "visitor" },
  { name: "reset-password", path: "/reset-password?token=x", as: "visitor" },
  { name: "not-found", path: "/no-such-page", as: "visitor" },
  { name: "archive", path: "/releases", as: "visitor" },
  { name: "archive-empty", path: "/releases?q=zzzz-nothing-matches", as: "visitor" },
  { name: "release", path: () => `/releases/${state.slug}`, as: "visitor" },
  { name: "release-missing", path: "/releases/no-such-release", as: "visitor" },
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
  { name: "shortlist-reader", path: "/shortlist", as: "reader" },
  { name: "release-reader", path: () => `/releases/${state.slug}`, as: "reader" },
  { name: "dashboard", path: "/dashboard", as: "publisher" },
  { name: "organisation", path: "/dashboard/organisation", as: "publisher" },
  { name: "release-new", path: "/dashboard/releases/new", as: "publisher" },
  {
    name: "release-edit",
    path: () => `/dashboard/releases/${state.draftId}/edit`,
    as: "publisher",
  },
  { name: "admin-queue", path: "/admin", as: "admin" },
  { name: "admin-published", path: "/admin?status=PUBLISHED", as: "admin" },
  { name: "admin-organisations", path: "/admin/organisations?status=all", as: "admin" },
  { name: "admin-review", path: () => `/admin/releases/${state.reviewId}`, as: "admin" },
];

const only = process.env.UI_PAGES?.split(",");

for (const t of targets.filter((x) => !only || only.includes(x.name))) {
  test(`UI audit: ${t.name}`, async ({ page }) => {
    if (t.as !== "visitor") await loginAs(page, t.as);
    if (t.name === "release-edit" && !state.draftId) {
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
      state.draftId = (await res.json()).release.id;
    }
    if (
      t.name.startsWith("release") &&
      !t.name.includes("edit") &&
      !t.name.includes("new") &&
      !state.slug
    ) {
      const list = await (await page.request.get("/api/public/releases?pageSize=1")).json();
      state.slug = list.items?.[0]?.slug;
      test.skip(!state.slug, "no published releases yet");
    }
    if (t.name === "admin-review" && !state.reviewId) {
      // Any release the admin can see: pending first, then published, then rejected.
      for (const status of ["PENDING", "PUBLISHED", "REJECTED", "WITHDRAWN"]) {
        const list = await (await page.request.get(`/api/admin/releases?status=${status}`)).json();
        if (list.items?.length) {
          state.reviewId = list.items[0].id;
          break;
        }
      }
      test.skip(!state.reviewId, "no releases to review yet");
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
      const { smallTargets, serious } = await auditPage(page, t.name, width);
      if (smallTargets.length) console.log(`[${t.name} @${width}] small targets:`, smallTargets);
      problems.push(...serious.map((s) => `@${width} ${s}`));
    }
    expect(problems, "serious or critical accessibility issues").toEqual([]);
  });
}
