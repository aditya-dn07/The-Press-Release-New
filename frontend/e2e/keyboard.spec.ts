import { expect, test } from "@playwright/test";
import { adminCredentials } from "./helpers";

// TRD 15: keyboard-only login (through the admin portal), plus the skip link. (Escape on the editor panels is in journey.)

test("keyboard only: skip link, focus ring, log in with Enter", async ({ page }) => {
  const { email, password } = adminCredentials();
  await page.goto("/admin/login");

  // The first Tab reaches the skip link, which moves focus to the main content.
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible(); // visible when focused
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();

  // From the main content, Tab reaches the email field before anything else in the form.
  const emailField = page.getByLabel("Email address");
  for (
    let i = 0;
    i < 10 && !(await emailField.evaluate((el) => el === document.activeElement));
    i++
  )
    await page.keyboard.press("Tab");
  await expect(emailField).toBeFocused();
  // The focus ring is drawn (2 px outline).
  expect(await emailField.evaluate((el) => getComputedStyle(el).outlineWidth)).toBe("2px");
  await page.keyboard.type(email);
  await page.keyboard.press("Tab");
  await expect(page.locator("input[name=password]")).toBeFocused();
  await page.keyboard.type(password);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
});

test("keyboard only: the release archive search submits with Enter", async ({ page }) => {
  await page.goto("/releases");
  const search = page.locator("#main").getByRole("searchbox", { name: "Search" });
  await search.focus();
  await page.keyboard.type("lighthouse");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/q=lighthouse/);
});
