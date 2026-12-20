import { siteConfig } from "@/lib/config";

/** "19 Dec 2026, 3:05 pm" in the site timezone. */
export function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("en-NZ", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: siteConfig.timezone,
  }).format(new Date(iso));
}

/** "19 December 2026" in the site timezone. */
export function formatDate(iso: string) {
  return new Intl.DateTimeFormat(siteConfig.locale, {
    dateStyle: "long",
    timeZone: siteConfig.timezone,
  }).format(new Date(iso));
}
