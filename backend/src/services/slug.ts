/** "Manawatū-Whanganui" -> "manawatu-whanganui", "Hawke's Bay" -> "hawkes-bay" */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // strip accents and macrons
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Returns `base`, or `base-2`, `base-3`… the first one `isTaken` reports as free. */
export async function uniqueSlug(text: string, isTaken: (slug: string) => Promise<boolean>) {
  const base = slugify(text) || "item";
  for (let n = 1; n < 1000; n++) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    if (!(await isTaken(candidate))) return candidate;
  }
  throw new Error(`Could not find a free slug for "${text}"`);
}
