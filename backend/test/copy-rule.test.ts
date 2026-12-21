import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Change 6 copy rule (PRD 4.8): no em dashes, en dashes or spaced hyphens used as separators in
// anything a person reads: frontend source and content, seed and demo data, email templates.
// Dash characters are refused anywhere in these files (comments too, to keep the rule simple);
// spaced hyphens only inside strings and JSX text, where "a - b" would be visible.

const ROOT = join(import.meta.dirname, "..", "..");
const SCANNED = [
  "frontend/src",
  "frontend/public",
  "backend/seed-data",
  "backend/prisma/seed.ts",
  "backend/prisma/seed-demo.ts",
  "backend/src/services/email.service.ts",
  "backend/src/services/admin-account.ts",
  "backend/src/middleware/error.ts",
  "backend/src/validators",
  "backend/src/routes",
];
const TEXT_FILE = /\.(tsx?|mjs|css|md|json|txt|html|svg|webmanifest)$/;

/** Em dash, en dash, figure dash, horizontal bar, and their HTML or JavaScript escapes. */
const DASH = /[\u2012\u2013\u2014\u2015]|&[mn]dash;|&#x?(8211|8212|2013|2014);|\\u201[345]/i;
/** "word - word" or "word -- word" on one line. */
const SPACED_HYPHEN = /[^\s{(`"'][ \t]+-{1,2}[ \t]+\S/;
/** String literals and JSX text between tags. */
const VISIBLE_TEXT = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`|>[^<>{}]*</g;

function files(path: string): string[] {
  const full = join(ROOT, path);
  if (statSync(full).isFile()) return [full];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}

const lineOf = (source: string, index: number) => source.slice(0, index).split("\n").length;

/**
 * Every breach as "path:line: text", for a readable failure. `code`: only strings and JSX text
 * are checked for spaced hyphens; `prose`: all of it; `style`: dash characters only (CSS may
 * subtract inside calc()).
 */
export function copyRuleBreaches(
  source: string,
  path: string,
  kind: "code" | "prose" | "style",
): string[] {
  const out: string[] = [];
  source.split("\n").forEach((line, i) => {
    if (DASH.test(line)) out.push(`${path}:${i + 1}: dash: ${line.trim().slice(0, 100)}`);
  });
  if (kind === "style") return out;
  const texts = kind === "code" ? source.matchAll(VISIBLE_TEXT) : [{ 0: source, index: 0 }];
  for (const m of texts) {
    const hit = SPACED_HYPHEN.exec(m[0]);
    if (hit)
      out.push(
        `${path}:${lineOf(source, (m.index ?? 0) + hit.index)}: spaced hyphen: ${m[0]
          .slice(Math.max(0, hit.index - 30), hit.index + 30)
          .trim()}`,
      );
  }
  return out;
}

describe("copy rule: no dashes in visible text (Change 6)", () => {
  it("finds the characters and patterns it is meant to find", () => {
    expect(copyRuleBreaches("const a = 'Save \u2014 now';", "x.ts", "code")).toHaveLength(1);
    expect(copyRuleBreaches("<p>9\u201310 May</p>", "x.tsx", "code")).toHaveLength(1);
    expect(copyRuleBreaches("<p>Fast &mdash; simple</p>", "x.tsx", "code")).toHaveLength(1);
    expect(
      copyRuleBreaches('const t = "Pricing - The Press Release";', "x.ts", "code"),
    ).toHaveLength(1);
    expect(copyRuleBreaches("<h2>Plans -- and prices</h2>", "x.tsx", "code")).toHaveLength(1);
    // Allowed: arithmetic, hyphenated words, list markers at the start of a line, CSS.
    expect(copyRuleBreaches("const n = a - b;", "x.ts", "code")).toEqual([]);
    expect(copyRuleBreaches('const t = "well-known, e-mail";', "x.ts", "code")).toEqual([]);
    expect(copyRuleBreaches("const md = `Intro.\n\n- First\n- Second`;", "x.ts", "code")).toEqual(
      [],
    );
    expect(copyRuleBreaches(".a { margin: calc(1rem - 2px); }", "x.css", "style")).toEqual([]);
  });

  it("is kept in frontend source and content, seed data and email templates", () => {
    const breaches: string[] = [];
    for (const file of SCANNED.flatMap(files).filter((f) => TEXT_FILE.test(f))) {
      const path = relative(ROOT, file).replaceAll("\\", "/");
      const kind = /\.(tsx?|mjs)$/.test(file) ? "code" : /\.css$/.test(file) ? "style" : "prose";
      breaches.push(...copyRuleBreaches(readFileSync(file, "utf8"), path, kind));
    }
    expect(breaches).toEqual([]);
  });
});
