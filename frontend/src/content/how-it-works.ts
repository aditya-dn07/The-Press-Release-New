import type { PageContent } from "./types";

// Source: the earlier project's How it works page. Rewritten where it described features that
// are not part of Phase 1 (RSS feeds, company newsrooms, email notifications, /publisher/start).
export const howItWorks: PageContent = {
  eyebrow: "How it works",
  title: "Every announcement starts a conversation.",
  intro: "Discover the news. Prepare your story. Give it a place to be found.",
  layout: "cards",
  sections: [
    {
      eyebrow: "01 / Discover",
      heading: "Read a release",
      body: [
        {
          p: "Browse published announcements, search the archive, or filter by industry, region and date. Each release has its own page.",
        },
      ],
      link: { href: "/releases", label: "Explore the archive" },
    },
    {
      eyebrow: "02 / Prepare",
      heading: "Share your news",
      body: [
        {
          p: "Register your organisation, prepare a draft in your publisher dashboard and submit it for editorial review. Our team verifies each new organisation before its first release can be submitted.",
        },
      ],
      link: { href: "/register?role=publisher", label: "Register as a publisher" },
    },
    {
      eyebrow: "03 / Publish",
      heading: "A home for your story",
      body: [
        {
          p: "Once approved, your release is published on this site with its own page, where readers can find it through search or by browsing an industry or region.",
        },
      ],
      link: { href: "/releases", label: "See published releases" },
    },
    {
      eyebrow: "The review",
      heading: "What happens after you submit",
      body: [
        {
          list: [
            "Your release waits in our review queue and cannot be changed while it is being checked.",
            "If it is approved, it is published and we email you a link.",
            "If something needs to change, we email you the reason. You can edit the release and submit it again.",
          ],
        },
      ],
    },
  ],
  cta: {
    heading: "Ready to shape your announcement?",
    text: "Start with a clear headline, confirmed facts and a story worth sharing.",
    link: { href: "/editorial-guidelines", label: "Read the guidelines" },
  },
};
