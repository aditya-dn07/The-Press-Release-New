import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// Change 3: readable addresses. Public pages are /releases/{organisation}/{release}; old
// one-part addresses answer 301; dashboard and admin addresses are "{title}-{code}", no UUIDs.

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** A demo release's address from before Change 3 (kept as its legacy slug by the seed). */
function oldDemoSlug() {
  const source = readFileSync("../backend/seed-data/demo-releases.ts", "utf8");
  const match = source.match(/slug: "([a-z0-9-]+)"/);
  if (!match) throw new Error("No demo slug found");
  return match[1];
}

test("an old /releases/{slug} address answers 301 with the new address", async ({ request }) => {
  const res = await request.get(`/releases/${oldDemoSlug()}`, { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  const location = new URL(res.headers().location, "http://x");
  expect(location.pathname).toMatch(/^\/releases\/[a-z0-9-]+-demo\/[a-z0-9-]{1,60}$/);
  const page = await request.get(location.pathname);
  expect(page.status()).toBe(200);
  const unknown = await request.get("/releases/no-such-old-release", { maxRedirects: 0 });
  expect(unknown.status()).toBe(404);
});

test("cards, canonical link and structured data use the new address", async ({ page }) => {
  await page.goto("/releases");
  const href = await page
    .locator('main article a[href^="/releases/"]')
    .first()
    .getAttribute("href");
  expect(href).toMatch(/^\/releases\/[a-z0-9-]+\/[a-z0-9-]+$/);
  await page.goto(href!);
  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(canonical).toContain(href!);
  // Demo releases are noindex and carry no structured data; check a real one if there is one.
  const ld = page.locator('script[type="application/ld+json"]');
  if (await ld.count()) {
    const data = JSON.parse((await ld.textContent()) ?? "{}");
    expect(data["@type"]).toBe("NewsArticle");
    expect(data.datePublished).toBeTruthy();
  }
  // The published date is on the page, not in the address.
  await expect(page.locator("article time").first()).toBeVisible();
});

test("dashboard and admin pages never show a UUID in the address", async ({ page }) => {
  await loginAs(page, "publisher");
  const tax = await (await page.request.get("/api/public/taxonomy")).json();
  const res = await page.request.post("/api/releases", {
    data: {
      title: "Readable address check for the dashboard",
      summary: "",
      industryId: tax.industries[0].id,
      regionId: tax.regions[0].id,
    },
  });
  const { release } = await res.json();
  await page.goto("/dashboard");
  const link = page.getByRole("link", { name: "Readable address check for the dashboard" }).first();
  const href = (await link.getAttribute("href"))!;
  expect(href).toBe(
    `/dashboard/releases/readable-address-check-for-the-dashboard-${release.code}/edit`,
  );
  expect(href).not.toMatch(UUID);

  // A stale title part or the raw id still finds the release, and the address is tidied up.
  await page.goto(`/dashboard/releases/some-old-title-${release.code}/edit`);
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await page.goto(`/dashboard/releases/${release.id}/edit`);
  await expect(page).toHaveURL(new RegExp(`${href}$`));

  await page.context().clearCookies();
  await loginAs(page, "admin");
  await page.goto("/admin?status=PUBLISHED");
  const adminHref = await page
    .locator('main a[href^="/admin/releases/"]')
    .first()
    .getAttribute("href");
  expect(adminHref).toMatch(/^\/admin\/releases\/[a-z0-9-]+-[a-z0-9]{8}$/);
  expect(adminHref).not.toMatch(UUID);
  await page.goto(adminHref!);
  await expect(page.getByRole("heading", { level: 1, name: "Review release" })).toBeVisible();
});
