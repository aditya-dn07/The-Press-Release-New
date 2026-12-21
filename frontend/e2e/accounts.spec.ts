import { expect, test } from "@playwright/test";
import { TEST_PASSWORD, accounts, loginAs } from "./helpers";

// PRD 3: the admin login comes from backend/.env, so the account page has no password form.

test("admin account page: password managed in the server settings", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Password", exact: true })).toBeVisible();
  await expect(
    page.getByText("The admin password is managed in the server settings"),
  ).toBeVisible();
  await expect(page.getByLabel("Current password")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Change password" })).toHaveCount(0);
});

test("reader account page: still has the change password form", async ({ page }) => {
  await loginAs(page, "reader");
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Change password" })).toBeVisible();
  await expect(page.getByLabel("Current password")).toBeVisible();
});

// PRD 4.1: separate portals per role, with the right login page for each protected area.

test("protected areas send visitors to their own login page with next", async ({ page }) => {
  for (const [path, login] of [
    ["/dashboard", "/publisher/login"],
    ["/dashboard/organisation", "/publisher/login"],
    ["/shortlist", "/login"],
    ["/account", "/login"],
    ["/admin", "/admin/login"],
    ["/admin/organisations?status=all", "/admin/login"],
  ]) {
    await page.goto(path);
    const url = new URL(page.url());
    expect(url.pathname, path).toBe(login);
    expect(url.searchParams.get("next"), path).toBe(path);
  }
  await page.goto("/login?next=%2Fshortlist");
  await expect(page.getByText("Please log in to continue")).toBeVisible();
});

test("each portal has its own heading and cross links; admin is not linked publicly", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { level: 1, name: "Reader login" })).toBeVisible();
  await expect(page.getByText("Reader portal")).toBeVisible();
  await page.locator("#main").getByRole("link", { name: "Publisher login" }).click();
  await expect(page).toHaveURL(/\/publisher\/login$/);
  await expect(page.getByRole("heading", { level: 1, name: "Publisher login" })).toBeVisible();
  await page.locator("#main").getByRole("link", { name: "Create a publisher account" }).click();
  await expect(page).toHaveURL(/\/publisher\/register$/);
  await expect(page.getByLabel("Organisation name")).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0); // no "I am a" choice any more
  await page.goto("/register");
  await expect(page.getByLabel("Organisation name")).toHaveCount(0);
  await page.goto("/register?role=publisher");
  await expect(page).toHaveURL(/\/publisher\/register$/);
  await page.goto("/");
  await expect(page.locator('header a[href^="/admin"], footer a[href^="/admin"]')).toHaveCount(0);
  await page.goto("/admin/login");
  await expect(page.getByRole("heading", { level: 1, name: "Admin login" })).toBeVisible();
  await expect(page.getByRole("link", { name: /forgot/i })).toHaveCount(0);
});

test("a publisher on Reader login is sent to Publisher login, then back to next", async ({
  page,
}) => {
  await loginAs(page, "publisher"); // makes sure the account exists
  await page.context().clearCookies();
  await page.goto("/login?next=%2Fdashboard%2Forganisation");
  await page.getByLabel("Email address").fill(accounts.publisher.email);
  await page.locator("input[name=password]").fill(TEST_PASSWORD);
  await page.locator("input[name=password]").press("Enter");
  await expect(
    page.getByText("This is a publisher account, please use Publisher login."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Go to Publisher login" }).click();
  await expect(page).toHaveURL(/\/publisher\/login\?next=%2Fdashboard%2Forganisation/);
  await page.getByLabel("Email address").fill(accounts.publisher.email);
  await page.locator("input[name=password]").fill(TEST_PASSWORD);
  await page.locator("input[name=password]").press("Enter");
  await page.waitForURL(/\/dashboard\/organisation$/);
});

test("the admin portal gives only a generic error to a reader", async ({ page }) => {
  await loginAs(page, "reader");
  await page.context().clearCookies();
  await page.goto("/admin/login");
  await page.getByLabel("Email address").fill(accounts.reader.email);
  await page.locator("input[name=password]").fill(TEST_PASSWORD);
  await page.locator("input[name=password]").press("Enter");
  await expect(page.getByText("The email or password is incorrect")).toBeVisible();
  await expect(page.getByRole("link", { name: /Go to/ })).toHaveCount(0);
});

test("password forms post, so a submit before the page loads never puts a password in the address", async ({
  page,
}) => {
  for (const path of [
    "/login",
    "/register",
    "/publisher/login",
    "/publisher/register",
    "/admin/login",
  ]) {
    await page.goto(path);
    const form = page.locator("form:has(input[type=password])");
    await expect(form, path).toHaveAttribute("method", "post");
  }
});

test("login says when you are not registered, and when the password is wrong", async ({ page }) => {
  await loginAs(page, "reader"); // makes sure the reader exists
  await page.context().clearCookies();

  await page.goto("/login");
  await page.getByLabel("Email address").fill(`nobody-${Date.now()}@example.com`);
  await page.locator("input[name=password]").fill("some-password-123");
  await page.locator("input[name=password]").press("Enter");
  await expect(page.getByText("You are not registered yet.", { exact: false })).toBeVisible();
  await expect(page.getByText("No account uses this email address.")).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeFocused();
  await expect(
    page.locator("form").getByRole("link", { name: "Create a reader account" }),
  ).toHaveAttribute("href", "/register");

  await page.getByLabel("Email address").fill(accounts.reader.email);
  await page.locator("input[name=password]").fill("not-the-password-123");
  await page.locator("input[name=password]").press("Enter");
  await expect(page.getByText("The password is incorrect.", { exact: false })).toBeVisible();
  await expect(page.getByText("This password is incorrect.")).toBeVisible();
  await expect(page.locator("input[name=password]")).toBeFocused();
  await expect(page.getByRole("link", { name: "Reset your password" })).toHaveAttribute(
    "href",
    "/forgot-password?portal=reader",
  );
  // What was typed stays in the form.
  await expect(page.getByLabel("Email address")).toHaveValue(accounts.reader.email);

  await page.goto("/publisher/login");
  await page.getByLabel("Email address").fill(`nobody-${Date.now()}@example.com`);
  await page.locator("input[name=password]").fill("some-password-123");
  await page.locator("input[name=password]").press("Enter");
  await expect(
    page.locator("form").getByRole("link", { name: "Create a publisher account" }),
  ).toBeVisible();
});

test("signing up with a registered email offers to log in instead", async ({ page }) => {
  await loginAs(page, "reader");
  await page.context().clearCookies();
  await page.goto("/register");
  await page.getByLabel("Your name").fill("Erin Again");
  await page.getByLabel("Email address").fill(accounts.reader.email);
  await page.locator("input[name=password]").fill("a-long-enough-password");
  await page.getByRole("button", { name: "Create reader account" }).click();
  await expect(
    page.getByText("An account with this email already exists.", { exact: false }).first(),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Log in instead" })).toHaveAttribute(
    "href",
    "/login",
  );
});
