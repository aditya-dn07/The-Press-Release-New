import { randomInt } from "node:crypto";

// Letters NFKD does not split into a base letter and an accent.
const SPECIAL_LETTERS: Record<string, string> = {
  ß: "ss",
  æ: "ae",
  œ: "oe",
  ø: "o",
  đ: "d",
  ð: "d",
  ł: "l",
  þ: "th",
  ı: "i",
};

/** "Manawatū-Whanganui" -> "manawatu-whanganui", "Hawke's Bay" -> "hawkes-bay" */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ßæœøđðłþı]/g, (c) => SPECIAL_LETTERS[c] ?? c)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // strip accents and macrons
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const RELEASE_SLUG_MAX = 60;

/**
 * A release's public slug from its title (PRD 4.2): lowercase, accents removed, at most 60
 * characters, cut at a word boundary. A title with no Latin letters or digits becomes "release".
 */
export function releaseSlugBase(title: string): string {
  const slug = slugify(title);
  if (!slug) return "release";
  if (slug.length <= RELEASE_SLUG_MAX) return slug;
  const cut = slug.slice(0, RELEASE_SLUG_MAX + 1);
  const atWord = cut.lastIndexOf("-");
  return (atWord > 0 ? cut.slice(0, atWord) : slug.slice(0, RELEASE_SLUG_MAX)).replace(/-+$/, "");
}

/** Returns `base`, or `base-2`, `base-3`… the first one `isTaken` reports as free. */
export async function uniqueSlug(text: string, isTaken: (slug: string) => Promise<boolean>) {
  return uniqueFrom(slugify(text) || "item", isTaken);
}

export async function uniqueFrom(base: string, isTaken: (slug: string) => Promise<boolean>) {
  for (let n = 1; n < 1000; n++) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    if (!(await isTaken(candidate))) return candidate;
  }
  throw new Error(`Could not find a free slug for "${base}"`);
}

// ── Release codes ─────────────────────────────────────────────────────────────────────────────

/** No 0/o, 1/l/i: easy to read aloud and copy. */
const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const CODE_LENGTH = 8;
export const CODE_PATTERN = /^[a-z0-9]{8}$/;

export function randomCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

/** A code no other release has (31^8 possibilities, so a retry is very rare). */
export async function uniqueCode(isTaken: (code: string) => Promise<boolean>) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomCode();
    if (!(await isTaken(code))) return code;
  }
  throw new Error("Could not find a free release code");
}

/**
 * The code at the end of a dashboard or admin URL part: "solar-workshop-opens-ab3k9mtp" ->
 * "ab3k9mtp". The title part is only for reading and may be out of date. Null if there is none.
 */
export function codeFromRef(ref: string): string | null {
  const code = ref.slice(ref.lastIndexOf("-") + 1).toLowerCase();
  return CODE_PATTERN.test(code) ? code : null;
}

/** "{title-slug}-{code}" for dashboard and admin URLs. */
export const releaseRef = (title: string, code: string) => `${releaseSlugBase(title)}-${code}`;

/** The public address of a release (PRD 4.2): /releases/{organisation-slug}/{release-slug}. */
export const publicReleasePath = (organisationSlug: string, slug: string) =>
  `/releases/${encodeURIComponent(organisationSlug)}/${encodeURIComponent(slug)}`;
