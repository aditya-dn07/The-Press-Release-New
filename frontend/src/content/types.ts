// Static page content (PRD 4.7, TRD 13): plain typed objects, no CMS in Phase 1.

export type Block = { p: string } | { list: string[] } | { h3: string };

export type Section = {
  /** Small label above the heading, e.g. "01 / Discover". */
  eyebrow?: string;
  heading: string;
  body: Block[];
  link?: { href: string; label: string };
};

export type PageContent = {
  eyebrow?: string;
  title: string;
  intro: string;
  /** Shown above the content, e.g. "Draft: under legal review". */
  draftNotice?: string;
  /** Last reviewed date for legal pages. */
  updated?: string;
  /** "cards" shows sections side by side; "article" reads top to bottom. */
  layout: "cards" | "article";
  sections: Section[];
  cta?: { heading: string; text: string; link: { href: string; label: string } };
};
