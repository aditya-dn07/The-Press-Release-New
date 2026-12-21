import { expect, test } from "@playwright/test";
import { accounts, auditPage, loginAs } from "./helpers";

// Change 5: the site header. Desktop from 1024 px; below that a search button and a drawer.

test.describe("desktop header", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("nav, search and the Log in menu work from the keyboard", async ({ page }) => {
    await page.goto("/pricing");
    const header = page.getByRole("banner");
    const nav = header.getByRole("navigation", { name: "Main" });
    for (const label of ["Releases", "How it works", "Pricing", "About"])
      await expect(nav.getByRole("link", { name: label })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Pricing" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(header.getByRole("link", { name: "Publish" })).toHaveAttribute(
      "href",
      "/publisher/register",
    );

    // Log in menu: Enter opens it, links are reachable with Tab, Escape closes it.
    const logIn = header.getByRole("button", { name: "Log in" });
    await logIn.focus();
    await page.keyboard.press("Enter");
    await expect(logIn).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(header.getByRole("link", { name: "Reader login" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(header.getByRole("link", { name: "Publisher login" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(logIn).toHaveAttribute("aria-expanded", "false");
    await expect(logIn).toBeFocused();

    // Mouse: open, then a click outside closes it.
    await logIn.click();
    await expect(header.getByRole("link", { name: "Publisher login" })).toBeVisible();
    await page.locator("#main").click({ position: { x: 5, y: 200 } });
    await expect(header.getByRole("link", { name: "Publisher login" })).toBeHidden();

    // Search goes to the archive.
    await header.getByRole("searchbox", { name: "Search releases" }).fill("solar");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/releases\?q=solar$/);
  });

  test("sticky, with a shadow once the page scrolls", async ({ page }) => {
    await page.goto("/faqs");
    const header = page.getByRole("banner");
    expect(await header.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
    expect(await header.evaluate((el) => getComputedStyle(el).boxShadow)).toBe("none");
    await page.mouse.wheel(0, 600);
    await expect
      .poll(() => header.evaluate((el) => getComputedStyle(el).boxShadow))
      .not.toBe("none");
    await expect(header).toBeInViewport();
  });

  for (const role of ["reader", "publisher", "admin"] as const) {
    test(`account menu for a ${role}`, async ({ page }) => {
      await loginAs(page, role);
      await page.goto("/account");
      const header = page.getByRole("banner");
      const button = header.getByRole("button", { name: "Account menu" });
      if (role !== "admin")
        await expect(button).toContainText(
          role === "reader" ? "ER" : "PP", // Erin Reader, Pat Publisher
        );
      await button.click();
      const expected = {
        reader: "Shortlist",
        publisher: "Dashboard",
        admin: "Admin",
      }[role];
      await expect(header.getByRole("link", { name: expected, exact: true })).toBeVisible();
      await expect(header.getByRole("link", { name: "Account", exact: true })).toHaveAttribute(
        "aria-current",
        "page",
      );
      for (const other of ["Shortlist", "Dashboard", "Admin"].filter((x) => x !== expected))
        await expect(header.getByRole("link", { name: other, exact: true })).toHaveCount(0);
      if (role !== "admin") await expect(header.getByText(accounts[role].email)).toBeVisible();
      await expect(header.getByRole("button", { name: "Log out" })).toBeVisible();
      await expect(header.getByRole("button", { name: "Log in" })).toHaveCount(0);
    });
  }
});

test.describe("mobile header", () => {
  test.use({ viewport: { width: 360, height: 780 } });

  test("search button and an accessible drawer", async ({ page }) => {
    await page.goto("/how-it-works");
    const header = page.getByRole("banner");
    await expect(header.getByRole("navigation", { name: "Main" })).toBeHidden();

    // Search button opens a search field with focus in it.
    await header.getByRole("button", { name: "Search releases" }).click();
    await expect(header.getByRole("searchbox", { name: "Search releases" })).toBeFocused();
    await header.getByRole("button", { name: "Close search" }).click();

    // Drawer: focus moves in, Tab stays inside, Escape closes and returns focus.
    const menu = header.getByRole("button", { name: "Menu" });
    await menu.click();
    const drawer = page.getByRole("dialog", { name: "Menu" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("button", { name: "Close menu" })).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
    await expect(drawer.getByRole("link", { name: "How it works" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      expect(await drawer.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    // Every control in the drawer is at least 44 px tall.
    const heights = await drawer
      .locator("a, button, input")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(menu).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("");

    // A link in the drawer navigates and closes it.
    await menu.click();
    await drawer.getByRole("link", { name: "Publisher login" }).click();
    await expect(page).toHaveURL(/\/publisher\/login$/);
    await expect(drawer).toBeHidden();
  });

  test("the drawer passes the UI checks with an account open", async ({ page }) => {
    await loginAs(page, "publisher");
    await page.goto("/");
    await page.getByRole("banner").getByRole("button", { name: "Menu" }).click();
    const drawer = page.getByRole("dialog", { name: "Menu" });
    await expect(drawer.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(drawer.getByRole("button", { name: "Log out" })).toBeVisible();
    for (const width of [360, 390, 768]) {
      const { serious } = await auditPage(page, `drawer-${width}`, width);
      expect(serious).toEqual([]);
    }
  });
});
