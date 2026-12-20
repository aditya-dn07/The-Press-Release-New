import type { PageContent } from "./types";

// DRAFT written for Phase 1 (PRD 4.7: there is no About page in the earlier project). The owner
// should review and replace this text.
export const about: PageContent = {
  eyebrow: "About us",
  title: "A trusted home for press releases.",
  intro:
    "The Press Release is where organisations publish their news and where anyone can read it, with every release checked by our editors first.",
  draftNotice: "Draft text: to be reviewed and completed by the owner before launch.",
  layout: "article",
  sections: [
    {
      heading: "What we do",
      body: [
        {
          p: "Organisations write their announcements, our editorial team reviews each one, and approved releases are published here for anyone to read, search and share. Reading is always free, and you never need an account to do it.",
        },
      ],
    },
    {
      heading: "Why it matters",
      body: [
        {
          p: "News from organisations is easier to trust when you know who it comes from and that someone has checked it. We verify every organisation before it can submit, and every release shows who issued it, when it was published and who to contact.",
        },
      ],
    },
    {
      heading: "Where we are starting",
      body: [
        {
          p: "We are starting with organisations in Aotearoa New Zealand, and the site is built so that more countries can follow.",
        },
      ],
      link: { href: "/how-it-works", label: "How it works" },
    },
  ],
  cta: {
    heading: "Talk to us",
    text: "Questions, ideas or a story to share? We would like to hear from you.",
    link: { href: "/contact", label: "Contact us" },
  },
};
