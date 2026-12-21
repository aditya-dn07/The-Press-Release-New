import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";
import AxeBuilder from "@axe-core/playwright";
import { expect, type APIRequestContext, type Page } from "@playwright/test";

/** Test accounts (test values only, recreated after every backend test run wipes the database). */
export const TEST_PASSWORD = "e2e-test-password-1";
export const accounts = {
  reader: { email: "e2e-reader@example.com", name: "Erin Reader" },
  publisher: {
    email: "e2e-publisher@example.com",
    name: "Pat Publisher",
    organisationName: "E2E Test Organisation",
    organisationWebsite: "https://example.org",
  },
};

/** The seeded admin, read from backend/.env (never printed). */
export function adminCredentials() {
  const file = "../backend/.env";
  const vars = existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
  const email = process.env.E2E_ADMIN_EMAIL ?? vars.ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD ?? vars.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env");
  return { email, password };
}

async function login(
  request: APIRequestContext,
  email: string,
  password: string,
  portal: "reader" | "publisher" | "admin",
) {
  return request.post("/api/auth/login", { data: { email, password, portal } });
}

type Cookies = Awaited<ReturnType<ReturnType<Page["context"]>["cookies"]>>;
type Role = "reader" | "publisher" | "admin";

/**
 * One session per role, kept in memory and in a file outside the project, so the suite stays
 * under the login rate limits (TRD 7.4) even when Playwright restarts its worker after a
 * failure. A saved session is used only if the API still recognises it with the right role.
 */
const sessions = new Map<string, Cookies>();
const sessionDir = join(tmpdir(), "tpr-e2e-sessions");
const sessionFile = (role: Role) =>
  join(
    sessionDir,
    `${new URL(process.env.E2E_BASE_URL ?? "http://localhost:3000").port}-${role}.json`,
  );

function readSaved(role: Role): Cookies | null {
  try {
    return JSON.parse(readFileSync(sessionFile(role), "utf8")) as Cookies;
  } catch {
    return null;
  }
}

async function sessionWorks(page: Page, role: Role) {
  const res = await page.context().request.get("/api/auth/me");
  const body = res.ok() ? await res.json() : null;
  return body?.user?.role === role.toUpperCase();
}

/** Logs the page's browser context in as the role, registering the account first if needed. */
export async function loginAs(page: Page, role: Role) {
  const cached = sessions.get(role) ?? readSaved(role);
  if (cached) {
    await page.context().addCookies(cached);
    if (sessions.has(role) || (await sessionWorks(page, role))) {
      sessions.set(role, cached);
      return;
    }
    await page.context().clearCookies();
  }
  await logInFresh(page, role);
  const cookies = await page.context().cookies();
  sessions.set(role, cookies);
  mkdirSync(sessionDir, { recursive: true });
  writeFileSync(sessionFile(role), JSON.stringify(cookies));
}

async function logInFresh(page: Page, role: Role) {
  const request = page.context().request;
  if (role === "admin") {
    const { email, password } = adminCredentials();
    const res = await login(request, email, password, "admin");
    expect(res.ok(), "admin login (ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env)").toBeTruthy();
    return;
  }
  const account = accounts[role];
  let res = await login(request, account.email, TEST_PASSWORD, role);
  if (res.status() === 401) {
    res = await request.post(`/api/auth/register/${role}`, {
      data: { password: TEST_PASSWORD, ...account },
    });
  }
  expect(res.ok(), `${role} login or registration`).toBeTruthy();
}

export const viewports = [360, 390, 768, 1280] as const;

/**
 * The UI checks run on every page: no horizontal scroll, no serious or critical axe issues.
 * Small tap targets are returned for review (inline text links are allowed to be small).
 */
export async function auditPage(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: width < 768 ? 800 : 900 });
  await page.waitForLoadState("networkidle");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${name} @${width}px scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);

  const smallTargets = await page.evaluate(() => {
    const out: string[] = [];
    const els = document.querySelectorAll<HTMLElement>(
      "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button]",
    );
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue; // visually hidden
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      if (el.closest("[aria-hidden=true]")) continue; // e.g. the contact form honeypot
      // Links inside running text are exempt (WCAG 2.5.8 inline exception).
      if (el.tagName === "A" && el.closest("p, li p, dd, .prose, td")) continue;
      if (el.tagName === "INPUT" && ["checkbox", "radio"].includes((el as HTMLInputElement).type)) {
        const label = el.closest("label");
        const lr = label?.getBoundingClientRect();
        if (lr && lr.height >= 44) continue;
      }
      if (r.height < 44 || r.width < 44) {
        const label = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40);
        out.push(
          `${el.tagName.toLowerCase()} "${label}" ${Math.round(r.width)}x${Math.round(r.height)}`,
        );
      }
    }
    return out;
  });

  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = axe.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map(
      (v) =>
        `${v.id}: ${v.nodes
          .map((n) => n.target.join(" "))
          .slice(0, 3)
          .join(" | ")}`,
    );

  await page.screenshot({ path: `test-results/ui/${name}-${width}.png`, fullPage: true });
  return { smallTargets, serious };
}
