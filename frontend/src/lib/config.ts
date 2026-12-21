// Site-wide settings in one place (PRD section 9). Components read from here, never hard-code.
export const siteConfig = {
  name: "The Press Release",
  tagline: "Publish. Be seen. Be trusted.",
  description:
    "Press releases from organisations, checked by our editors before they are published.",
  defaultCountry: "NZ",
  timezone: "Pacific/Auckland",
  locale: "en-NZ",
  currency: "NZD",
} as const;

/** Canonical site address for metadata, canonical links and the sitemap (no trailing slash). */
export const siteUrl = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

// Main navigation.
export const mainNav = [
  { href: "/releases", label: "Releases" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
] as const;

/** Where "Publish" sends a visitor: the publisher portal's registration (PRD 4.1). */
export const publishHref = "/publisher/register";

/** Footer links, in three groups. */
export const footerNav = [
  {
    heading: "Read",
    links: [
      { href: "/releases", label: "Releases" },
      { href: "/why-us", label: "Why us" },
      { href: "/faqs", label: "FAQs" },
    ],
  },
  {
    heading: "Publish",
    links: [
      { href: "/how-it-works", label: "How it works" },
      { href: "/editorial-guidelines", label: "Editorial guidelines" },
      { href: "/pricing", label: "Pricing" },
      { href: "/publisher/login", label: "Publisher login" },
    ],
  },
  {
    heading: "About",
    links: [
      { href: "/about", label: "About us" },
      { href: "/contact", label: "Contact" },
      { href: "/terms", label: "Terms" },
      { href: "/privacy", label: "Privacy" },
    ],
  },
] as const;
