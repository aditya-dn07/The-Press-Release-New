import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

// Change 6: the editorial redesign. Layout and behaviour checks; the UI audit covers axe,
// overflow and tap targets on every page.

test("homepage: hero actions, lead featured card, industries with counts, steps", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const hero = page.getByRole("region", { name: /Press releases from organisations/ });
  await expect(hero.getByRole("searchbox", { name: "Search releases" })).toBeVisible();
  await expect(hero.getByRole("link", { name: "Browse releases" })).toHaveAttribute(
    "href",
    "/releases",
  );
  await expect(hero.getByRole("link", { name: "Publish a release" })).toHaveAttribute(
    "href",
    "/publisher/register",
  );

  const featured = page.getByRole("region", { name: "Featured releases" });
  if (await featured.count()) {
    // The lead card sits beside its image at desktop width.
    const lead = featured.locator("article").first();
    const display = await lead.evaluate((el) => getComputedStyle(el).display);
    expect(display).toBe("grid");
  }

  const industries = page.getByRole("region", { name: "Industries" });
  const first = industries.getByRole("link").first();
  await expect(first).toContainText(/\d+ releases?|No releases yet/);
  expect(await first.locator("svg").count()).toBeGreaterThan(0);

  const steps = page.getByRole("region", { name: /three steps/ });
  await expect(steps.getByRole("listitem")).toHaveCount(3);
});

test("cards lift on hover and the whole card shows focus", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/releases");
  const card = page.locator("main article").first();
  await card.hover();
  await expect.poll(() => card.evaluate((el) => getComputedStyle(el).transform)).not.toBe("none");
  await card.getByRole("link").first().focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  expect(await card.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
});

test("reduced motion: cards do not move", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/releases");
  const card = page.locator("main article").first();
  await card.hover();
  await page.waitForTimeout(300);
  expect(await card.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
});

test("archive filters open in a drawer on phones and still submit", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/releases?industry=education");
  const open = page.getByRole("button", { name: /^Filters/ });
  await expect(open).toContainText("1"); // one active filter
  await expect(page.getByLabel("Region")).toBeHidden();
  await open.click();
  const drawer = page.getByRole("dialog", { name: "Filters" });
  await expect(drawer.getByRole("button", { name: "Close filters" })).toBeFocused();
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    expect(await drawer.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(open).toBeFocused();

  await open.click();
  await drawer.getByLabel("Sort").selectOption("oldest");
  await drawer.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/industry=education/);
  await expect(page).toHaveURL(/sort=oldest/);
});

test("archive filters sit in the bar on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/releases");
  await expect(page.getByRole("button", { name: /^Filters/ })).toBeHidden();
  await expect(page.getByLabel("Region")).toBeVisible();
});

test("empty archive search shows a friendly empty state with a way back", async ({ page }) => {
  await page.goto("/releases?q=zzzz-nothing-matches");
  await expect(page.getByRole("heading", { name: "Nothing matches yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See all releases" })).toBeVisible();
});

test("dashboard: summary card per status filters the list", async ({ page }) => {
  await loginAs(page, "publisher");
  await page.goto("/dashboard");
  const summary = page.getByRole("navigation", { name: "Filter releases by status" });
  for (const label of ["All", "Drafts", "Pending review", "Published", "Rejected", "Withdrawn"])
    await expect(summary.getByRole("link", { name: new RegExp(`${label}$`) })).toBeVisible();
  await expect(summary.getByRole("link", { name: /All$/ })).toHaveAttribute("aria-current", "page");
  await summary.getByRole("link", { name: /Withdrawn$/ }).click();
  await expect(page).toHaveURL(/status=WITHDRAWN/);
  await expect(summary.getByRole("link", { name: /Withdrawn$/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("admin queue: status, age and a Review or Open action on each row", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/admin?status=PUBLISHED");
  const row = page
    .locator("main li")
    .filter({ has: page.getByRole("heading") })
    .first();
  if (await row.count()) {
    await expect(row.getByText("Published", { exact: true })).toBeVisible();
    const action = row.getByRole("link", { name: /^Open / });
    await expect(action).toHaveAttribute("href", /^\/admin\/releases\/[a-z0-9-]+$/);
  }
  await page.goto("/admin");
  const waiting = page
    .locator("main li")
    .filter({ has: page.getByRole("heading") })
    .filter({ hasText: /Waiting [0-9]|Since today/ })
    .first();
  if (await waiting.count())
    await expect(waiting.getByRole("link", { name: /^Review / })).toBeVisible();
  else
    await expect(
      page.getByRole("heading", { name: "Nothing is waiting for review" }),
    ).toBeVisible();
});

test("admin overview: people, releases, organisations and a publisher table", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/admin/overview");
  await expect(page.getByRole("heading", { name: "Overview", level: 1 })).toBeVisible();
  const tabs = page.getByRole("navigation", { name: "Admin sections" });
  await expect(tabs.getByRole("link", { name: "Overview" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  for (const label of ["Readers", "Publishers", "Live releases", "Waiting for review"])
    await expect(page.locator("main").getByText(label, { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Releases by status" })).toBeVisible();
  const table = page.getByRole("table");
  await expect(table.getByRole("columnheader", { name: "Live" })).toBeVisible();
  // Rows are ordered by live releases, most first.
  const live = await table
    .locator("tbody tr td:nth-child(3)")
    .evaluateAll((cells) => cells.map((c) => Number(c.textContent?.replace(/\D/g, ""))));
  expect(live.length).toBeGreaterThan(0);
  expect([...live].sort((a, b) => b - a)).toEqual(live);
  await tabs.getByRole("link", { name: "Review queue" }).click();
  await expect(page).toHaveURL(/\/admin$/);
});

test("a filter chosen while the page is still loading is kept", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  // Hold back the page's JavaScript until a filter has been chosen.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_next/static/chunks/**", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/releases", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Region").selectOption({ label: "Waikato" });
  release();
  // Once hydrated, the Filters button loses its hidden attribute (CSS still hides it at 1280).
  await expect(
    page.getByRole("button", { name: /^Filters/, includeHidden: true }),
  ).not.toHaveAttribute("hidden");
  await page.waitForLoadState("networkidle");
  await expect(page.getByLabel("Region")).toHaveValue("waikato");
});
