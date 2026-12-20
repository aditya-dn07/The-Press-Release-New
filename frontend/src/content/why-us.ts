import type { PageContent } from "./types";

// Source: the earlier project's Why us page. Rewritten where it mentioned location pages and
// company newsrooms (not part of Phase 1). The third panel describes the Phase 1 review process.
export const whyUs: PageContent = {
  eyebrow: "Why us",
  title: "Local stories. A wider perspective.",
  intro: "A dedicated place for announcements from organisations across Aotearoa New Zealand.",
  layout: "cards",
  sections: [
    {
      eyebrow: "01 / Built around Aotearoa",
      heading: "A New Zealand archive",
      body: [
        {
          p: "Find announcements by keyword, organisation name, industry, region or date.",
        },
      ],
      link: { href: "/releases", label: "Search the archive" },
    },
    {
      eyebrow: "02 / Context that matters",
      heading: "Read from the source",
      body: [
        {
          p: "Each announcement shows the issuing organisation, the publication date and a media contact.",
        },
      ],
      link: { href: "/releases", label: "Discover releases" },
    },
    {
      eyebrow: "03 / Checked first",
      heading: "Reviewed before it is published",
      body: [
        {
          p: "Organisations are verified before they can submit, and every release is reviewed by our editorial team before it goes live.",
        },
      ],
      link: { href: "/editorial-guidelines", label: "Our editorial guidelines" },
    },
  ],
};
