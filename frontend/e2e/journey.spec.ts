import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { adminCredentials } from "./helpers";

// End-to-end journey (PRD section 8 item 2, TRD 15): a publisher registers and is verified,
// writes a release with formatted text and an image, submits it, an admin approves it, it shows
// up in archive search, and a reader saves it to their shortlist.
//
// Needs both apps running, the seed applied, and working image uploads (Cloudinary keys).

const run = Date.now().toString(36);
const publisher = {
  name: "Jo Journey",
  email: `journey-pub-${run}@example.com`,
  password: "journey-password-1",
  org: `Journey Test Co ${run}`,
};
const releaseTitle = `Journey Test Co opens a solar workshop ${run}`;
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `test-results/journey/${name}.png`, fullPage: true });

/**
 * Stands in for clicking the emailed confirmation link: the console mail transport prints the
 * link in the backend terminal, which the test cannot read. Everything else goes through the UI.
 */
function confirmEmailInDb(email: string) {
  const backend = path.resolve("../backend");
  const file = path.join(backend, `.e2e-confirm-${run}.ts`);
  writeFileSync(
    file,
    `import { prisma } from "./src/db/prisma.js";
await prisma.user.update({ where: { email: ${JSON.stringify(email)} }, data: { emailVerifiedAt: new Date() } });
await prisma.$disconnect();
`,
  );
  try {
    // A sleeping Neon compute can refuse the first connection, so try a few times.
    for (let attempt = 1; ; attempt++) {
      try {
        execFileSync(
          process.execPath,
          [path.join(backend, "node_modules/tsx/dist/cli.mjs"), file],
          { cwd: backend, stdio: "inherit" },
        );
        break;
      } catch (err) {
        if (attempt === 3) throw err;
      }
    }
  } finally {
    rmSync(file, { force: true });
  }
}

async function logIn(page: Page, email: string, password: string, path = "/login") {
  await page.goto(path);
  await page.getByLabel("Email address").fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.locator("input[name=password]").press("Enter"); // Enter submits the form
  await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
}

const REJECT_REASON = "Please add the opening date and a quote from the workshop manager.";

test("publisher to admin to reader journey", async ({ page, browser }) => {
  test.setTimeout(600_000);
  const admin = await (await browser.newContext()).newPage();

  await test.step("publisher registers", async () => {
    await page.goto("/publisher/register");
    await page.getByLabel("Your name").fill(publisher.name);
    await page.getByLabel("Email address").fill(publisher.email);
    await page.locator("input[name=password]").fill(publisher.password);
    await page.getByLabel("Organisation name").fill(publisher.org);
    await page.getByLabel("Website").fill("journey.example.org");
    await page.getByRole("button", { name: /create (publisher|reader) account/i }).click();
    await expect(page.getByText("Your account is ready")).toBeVisible();
    await page.getByRole("link", { name: "Continue" }).click();
    await page.waitForURL(/\/dashboard$/);
  });

  await test.step("pending organisation cannot submit", async () => {
    await page.goto("/dashboard/releases/new");
    await expect(page.getByText("You cannot submit yet")).toBeVisible();
    await expect(page.getByRole("button", { name: "Submit for review" })).toBeDisabled();
  });

  confirmEmailInDb(publisher.email);

  await test.step("admin verifies the organisation", async () => {
    const { email, password } = adminCredentials();
    await logIn(admin, email, password, "/admin/login");
    await admin.getByRole("button", { name: "Account menu" }).click(); // header (Change 5)
    await admin.getByRole("link", { name: "Admin", exact: true }).click();
    await admin.waitForURL(/\/admin\/overview$/);
    await expect(admin.getByRole("heading", { name: "Overview", level: 1 })).toBeVisible();
    await admin
      .getByRole("navigation", { name: "Admin sections" })
      .getByRole("link", { name: "Organisations" })
      .click();
    const card = admin.getByRole("listitem").filter({ hasText: publisher.org });
    await card.getByRole("button", { name: /^Verify/ }).click();
    await expect(admin.getByText(`${publisher.org} is verified.`, { exact: false })).toBeVisible();
    await expect(admin).toHaveURL(/done=verify/);
    await shot(admin, "m3-organisation-verified");
  });

  await test.step("write a release with formatting and an image", async () => {
    await page.goto("/dashboard/releases/new");
    await page.getByLabel("Title").fill(releaseTitle);
    await page
      .getByLabel("Summary")
      .fill("A community solar workshop opens in Hamilton, training forty apprentices each year.");
    const editor = page.locator(".ProseMirror");
    await editor.click();
    await page.getByRole("button", { name: "Heading", exact: true }).click();
    await page.keyboard.type("Training the next generation");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Bold" }).click();
    await page.keyboard.type("Big news for Waikato. ");
    await page.getByRole("button", { name: "Bold" }).click();
    await page.keyboard.type(
      "The workshop will train apprentices in solar installation, battery storage and safe " +
        "electrical work. It is funded by local businesses and the regional council, and will " +
        "open its doors to the public on the first Saturday of every month for free tours and " +
        "talks about home energy. Local schools are invited to book visits for their students.",
    );
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Bulleted list" }).click();
    await page.keyboard.type("Forty apprentices a year");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Free monthly tours");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");

    // The image panel closes with Escape (keyboard check), then is opened for real.
    await page.getByRole("button", { name: "Image", exact: true }).click();
    await page.getByLabel("Alt text").press("Escape");
    await expect(page.getByRole("button", { name: "Insert image" })).toBeHidden();
    await page.getByRole("button", { name: "Image", exact: true }).click();
    await page
      .locator('[data-testid="rich-text-editor"] input[type=file]')
      .setInputFiles(path.resolve("public/assets/logo-tpr.png"));
    await expect(page.getByText("Uploading…")).toBeHidden({ timeout: 60_000 });
    await page.getByLabel("Alt text").fill("The Press Release logo on a white background");
    await page.getByLabel("Caption").fill("Our logo");
    await page.getByRole("button", { name: "Insert image" }).click();
    await expect(editor.locator("figure img")).toBeVisible();

    // A table (Change 4): insert, type with Tab between cells, add a row and a column, toggle
    // the header row off and on, add a caption, all from the keyboard-reachable toolbar.
    await editor.press("Control+End");
    await page.getByRole("button", { name: "Table", exact: true }).click();
    const tableBar = page.getByRole("toolbar", { name: "Table" });
    await expect(tableBar).toBeVisible();
    for (const cell of ["Course", "Weeks", "Places", "Solar", "6", "20", "Battery", "4", "12"]) {
      await page.keyboard.type(cell);
      await page.keyboard.press("Tab");
    }
    await editor.locator("td").last().click();
    await tableBar.getByRole("button", { name: "Add row below" }).click();
    await page.keyboard.press("ArrowDown"); // into the new row
    await page.keyboard.type("Safety");
    await tableBar.getByRole("button", { name: "Add column to the right" }).click();
    await expect(tableBar.getByText("Table 4 × 4")).toBeVisible();
    await editor.locator("tr").first().locator("th").last().click(); // the new, empty column
    await tableBar.getByRole("button", { name: "Remove column" }).click();
    await expect(tableBar.getByText("Table 4 × 3")).toBeVisible();
    const headerRow = tableBar.getByRole("button", { name: "Header row" });
    await expect(headerRow).toHaveAttribute("aria-pressed", "true");
    await headerRow.click();
    await expect(editor.locator("th")).toHaveCount(0);
    await headerRow.click();
    await expect(editor.locator("th")).toHaveCount(3);
    await tableBar.getByRole("button", { name: "Edit table caption" }).click();
    await page.getByRole("textbox", { name: "Table caption" }).fill("Courses on offer");
    await page.getByRole("textbox", { name: "Table caption" }).press("Enter");
    await expect(page.getByText("Caption: Courses on offer.")).toBeVisible();

    await page.getByLabel("Industry").selectOption({ label: "Energy and Utilities" });
    await page.getByLabel("Region").selectOption({ label: "Waikato" });
    await page.getByLabel("City or town").fill("Hamilton");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText(/Draft saved at/)).toBeVisible();
    // Readable address: "{title-slug}-{code}", no UUID (Change 3).
    await expect(page).toHaveURL(
      new RegExp(
        `/dashboard/releases/journey-test-co-opens-a-solar-workshop-${run}-[a-z0-9]{8}/edit$`,
      ),
    );
    await shot(page, "m2-draft-saved");
  });

  await test.step("duplicate the draft, then delete the copy", async () => {
    const editUrl = page.url();
    await page.goto("/dashboard?status=DRAFT");
    const row = page.getByRole("listitem").filter({ hasText: releaseTitle });
    await row.getByRole("button", { name: /duplicate as draft/i }).click();
    await page.waitForURL(/duplicated=1/);
    await page.goto("/dashboard?status=DRAFT");
    const drafts = page.getByRole("listitem").filter({ hasText: releaseTitle });
    await expect(drafts).toHaveCount(2);
    await drafts
      .first()
      .getByRole("button", { name: /^delete/i })
      .click();
    await page.getByRole("button", { name: "Yes, delete draft" }).click();
    await expect(page.getByText("Draft deleted.")).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: releaseTitle })).toHaveCount(1);
    await page.goto(editUrl);
  });

  await test.step("submit without the declaration lists what is missing", async () => {
    await page.getByRole("button", { name: "Submit for review" }).click();
    const problem = page.getByRole("alert").filter({ hasText: "not ready to submit" });
    await expect(problem).toBeVisible();
    await expect(problem.getByRole("link", { name: /declaration/i })).toBeVisible();
    await shot(page, "m2-missing-list");
  });

  await test.step("submit with the declaration", async () => {
    await page.getByLabel(/I am authorised to publish/).check();
    await page.getByRole("button", { name: "Submit for review" }).click();
    await page.waitForURL(/\/dashboard\?submitted=1/);
    await expect(page.getByText("Submitted for review.")).toBeVisible();
    const row = page.getByRole("listitem").filter({ hasText: releaseTitle });
    await expect(row.getByText("Pending review")).toBeVisible();
    await shot(page, "m2-dashboard-pending");
  });

  await test.step("admin rejects with a reason (too short first)", async () => {
    await admin.goto("/admin");
    await admin.getByRole("link", { name: releaseTitle, exact: true }).click();
    await expect(admin.getByRole("heading", { name: releaseTitle })).toBeVisible();
    await expect(admin.locator("article figure img").first()).toBeVisible();
    await admin.getByLabel("Reason for rejecting").fill("Too short");
    await admin.getByRole("button", { name: "Reject and email the publisher" }).click();
    await expect(admin.getByText(/at least 20 characters/).last()).toBeVisible();
    await admin.getByLabel("Reason for rejecting").fill(REJECT_REASON);
    await admin.getByRole("button", { name: "Reject and email the publisher" }).click();
    await admin.waitForURL(/\/admin\?done=rejected/);
    await expect(admin.getByText(/Release rejected/)).toBeVisible();
  });

  await test.step("publisher sees the reason, edits and resubmits", async () => {
    await page.goto("/dashboard");
    const row = page.getByRole("listitem").filter({ hasText: releaseTitle });
    await expect(row.getByText("Rejected", { exact: true })).toBeVisible();
    await expect(row.getByText(REJECT_REASON)).toBeVisible();
    await row.getByRole("link", { name: /^Edit/ }).click();
    await expect(page.getByText(REJECT_REASON)).toBeVisible();
    await expect(page.getByText(/^\d+ words/)).not.toHaveText(/^0 words/);
    await page.locator(".ProseMirror").click();
    await page.keyboard.press("Control+End");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Quote" }).click();
    await page.keyboard.type("We open on 1 March, said the workshop manager.");
    await page.getByLabel(/I am authorised to publish/).check();
    await page.getByRole("button", { name: "Submit for review" }).click();
    await page.waitForURL(/\/dashboard\?submitted=1/);
  });

  await test.step("admin approves, features it, and sees the history", async () => {
    await admin.goto("/admin");
    await admin.getByRole("link", { name: releaseTitle, exact: true }).click();
    await expect(admin.getByText(REJECT_REASON)).toBeVisible(); // history kept
    await admin.getByRole("button", { name: "Approve and publish" }).click();
    await admin.waitForURL(/\/admin\?done=approved/);
    await admin
      .getByRole("navigation", { name: "Filter releases by status" })
      .getByRole("link", { name: /Published$/ })
      .click();
    await admin.getByRole("link", { name: releaseTitle, exact: true }).click();
    await admin.getByRole("button", { name: "Feature on homepage" }).click();
    await expect(admin.getByRole("button", { name: "Stop featuring" })).toBeVisible();
    await expect(admin.getByText("Approved", { exact: true })).toBeVisible();
    await shot(admin, "m3-review-published");
  });

  await test.step("publisher sees it published", async () => {
    await page.goto("/dashboard?status=PUBLISHED");
    const row = page.getByRole("listitem").filter({ hasText: releaseTitle });
    await expect(row.getByText("Published", { exact: true })).toBeVisible();
  });
  let releaseUrl = "";
  await test.step("the release is found by archive search; filters live in the URL", async () => {
    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto("/releases");
    await visitor.locator("#main").getByRole("searchbox", { name: "Search" }).fill(run);
    await visitor.locator("#main").getByRole("searchbox", { name: "Search" }).press("Enter");
    await visitor.waitForURL(new RegExp(`q=${run}`));
    await expect(visitor.getByRole("heading", { name: /^1 release matching/ })).toBeVisible();
    await visitor.getByLabel("Industry").selectOption({ label: "Energy and Utilities" });
    await visitor.getByLabel("Region").selectOption({ label: "Waikato" });
    await visitor.getByRole("button", { name: "Apply filters" }).click();
    await visitor.waitForURL(/industry=energy-and-utilities/);
    await expect(visitor).toHaveURL(/region=waikato/);
    await expect(visitor.getByRole("link", { name: releaseTitle })).toBeVisible();
    await shot(visitor, "m4-archive-filtered");
    await visitor.getByLabel("Region").selectOption({ label: "Otago" });
    await visitor.getByRole("button", { name: "Apply filters" }).click();
    await expect(visitor.getByRole("heading", { name: /^No releases found/ })).toBeVisible();

    await visitor.goto(`/releases?q=${run}`);
    await visitor.getByRole("link", { name: releaseTitle }).click();
    await expect(visitor.getByRole("heading", { level: 1, name: releaseTitle })).toBeVisible();
    releaseUrl = new URL(visitor.url()).pathname;
    // /releases/{organisation-slug}/{title-slug}: readable, no ids, no date (Change 3).
    expect(releaseUrl).toMatch(
      new RegExp(
        `^/releases/journey-test-co-${run}/journey-test-co-opens-a-solar-workshop-${run}$`,
      ),
    );
    await expect(visitor).toHaveTitle(new RegExp(releaseTitle));
    const head = (sel: string, attr = "content") => visitor.locator(sel).first().getAttribute(attr);
    expect(await head('meta[name="description"]')).toContain("community solar workshop");
    expect(await head('meta[property="og:title"]')).toBe(releaseTitle);
    expect(await head('link[rel="canonical"]', "href")).toContain(releaseUrl);
    await expect(visitor.locator('meta[name="robots"]')).toHaveCount(0);
    await expect(visitor.getByRole("button", { name: "Copy link" })).toBeVisible();
    await expect(visitor.getByRole("heading", { name: "Media contact" })).toBeVisible();
    await shot(visitor, "m4-release-page");

    // The table is in a focusable scroll region with its caption, readable at 360 px.
    const region = visitor.getByRole("region", { name: "Table: Courses on offer" });
    await expect(region.locator("caption")).toHaveText("Courses on offer");
    await expect(region.locator("th")).toHaveCount(3);
    await expect(region.locator("tr")).toHaveCount(4);
    await expect(region.locator("th").nth(2)).toHaveText("Places");
    await expect(region.locator("tr").last()).toContainText("Safety");
    await visitor.setViewportSize({ width: 360, height: 800 });
    await region.focus();
    await expect(region).toBeFocused();
    const sideways = await visitor.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sideways).toBeLessThanOrEqual(0);
    await region.scrollIntoViewIfNeeded();
    await shot(visitor, "m4-release-table-360");
    await visitor.setViewportSize({ width: 1280, height: 900 });

    await visitor.goto("/");
    const featured = visitor.getByRole("region", { name: "Featured releases" });
    await expect(featured.getByRole("link", { name: releaseTitle, exact: true })).toBeVisible();
    const sitemap = await visitor.request.get("/sitemap.xml");
    expect(await sitemap.text()).toContain(releaseUrl);
    const robots = await (await visitor.request.get("/robots.txt")).text();
    expect(robots).toContain("Sitemap:");
    expect(robots).toContain("Disallow: /admin");
    await visitor.context().close();
  });

  const reader = await (await browser.newContext()).newPage();
  await test.step("a logged-out reader clicks Save, registers, and lands back with it saved", async () => {
    await reader.goto(releaseUrl);
    await reader.locator("article").first().getByRole("link", { name: /^Save/ }).click();
    await reader.waitForURL(/\/login\?next=/);
    await reader.getByRole("link", { name: "Create a reader account" }).click();
    await reader.waitForURL(/\/register\?next=/);
    await reader.getByLabel("Your name").fill("Rae Reader");
    await reader.getByLabel("Email address").fill(`journey-reader-${run}@example.com`);
    await reader.locator("input[name=password]").fill("journey-password-2");
    await reader.getByRole("button", { name: /create (publisher|reader) account/i }).click();
    await reader.getByRole("link", { name: "Continue" }).click();
    await reader.waitForURL((url) => url.pathname === releaseUrl && !url.search.includes("save"));
    await expect(reader.getByText("Saved to your shortlist.")).toBeVisible();
    await expect(reader.getByRole("button", { name: /^Saved/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await shot(reader, "m5-saved-after-register");
  });

  await test.step("the reader's shortlist lists it; Save on a card toggles", async () => {
    await reader.getByRole("button", { name: "Account menu" }).click();
    await reader.getByRole("link", { name: "Shortlist", exact: true }).click();
    await reader.waitForURL(/\/shortlist$/);
    await expect(reader.getByRole("heading", { level: 2, name: releaseTitle })).toBeVisible();
    await expect(reader.getByText("1 saved release")).toBeVisible();

    await reader.goto(`/releases?q=${run}`);
    const card = reader.getByRole("article").filter({ hasText: releaseTitle });
    await card.getByRole("button", { name: /^Saved/ }).click(); // unsave from the card
    await expect(card.getByRole("button", { name: /^Save\b/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await card.getByRole("button", { name: /^Save\b/ }).click(); // and save again
    await expect(card.getByRole("button", { name: /^Saved/ })).toBeVisible();
  });

  // Last step: later checks (archive, shortlist) run before this.
  await test.step("admin unpublishes with a reason", async () => {
    await admin.goto("/admin?status=PUBLISHED");
    await admin.getByRole("link", { name: releaseTitle, exact: true }).click();
    await admin
      .getByLabel("Reason for unpublishing")
      .fill("Unpublished at the publisher's request.");
    await admin.getByRole("button", { name: "Unpublish", exact: true }).click();
    await admin.getByRole("button", { name: "Yes, unpublish" }).click();
    await expect(admin.getByText("Release unpublished.")).toBeVisible();
    await expect(admin.getByText("Unpublished", { exact: true }).first()).toBeVisible();
    await admin.setViewportSize({ width: 390, height: 844 });
    await shot(admin, "m3-review-unpublished-390");
    const gone = await admin.goto(releaseUrl);
    expect(gone?.status()).toBe(404);
    await expect(admin.getByRole("heading", { name: "We could not find that page" })).toBeVisible();
  });

  await test.step("the reader sees it as no longer available and removes it", async () => {
    await reader.goto("/shortlist");
    await expect(reader.locator("#main").getByText("No longer available")).toBeVisible();
    await expect(reader.getByRole("link", { name: releaseTitle })).toHaveCount(0);
    await shot(reader, "m5-no-longer-available");
    await reader.getByRole("button", { name: /^Remove/ }).click();
    await expect(reader.getByRole("heading", { name: "Nothing saved yet" })).toBeVisible();
  });
});
