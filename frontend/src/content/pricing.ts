import type { PageContent } from "./types";

// Source: the earlier project's Pricing page, which only said details were coming soon (PRD 4.7).
export const pricing: PageContent = {
  eyebrow: "Pricing",
  title: "Make room for your next story.",
  intro: "Publishing packages and pricing for organisations.",
  layout: "article",
  sections: [
    {
      eyebrow: "Details coming soon",
      heading: "A clear path to publication.",
      body: [
        { p: "Publishing packages and prices are to be announced." },
        { p: "Explore the publishing process or contact the team with your questions." },
      ],
      link: { href: "/how-it-works", label: "How it works" },
    },
  ],
  cta: {
    heading: "Questions about publishing?",
    text: "Tell us about your organisation and what you would like to publish.",
    link: { href: "/contact", label: "Contact the team" },
  },
};
