import type { PageContent } from "./types";

// Source: the earlier project's Editorial guidelines page. The hype in its introduction and the
// offer of editing help (not a Phase 1 service) were rewritten; "What we check" lists the
// Phase 1 submission rules (PRD 6).
export const editorialGuidelines: PageContent = {
  eyebrow: "Editorial guidelines",
  title: "Editorial guidelines",
  intro:
    "How to write a press release that journalists, readers and search engines can understand at a glance.",
  layout: "article",
  sections: [
    {
      heading: "The anatomy of a good release",
      body: [
        { h3: "1. The headline" },
        {
          p: "Keep it short: under 100 characters works well. It should be factual, active and highlight the most newsworthy part of your story, with your main keyword included naturally.",
        },
        { h3: "2. The dateline and lead paragraph" },
        {
          p: "Start with the place and date. The first paragraph should answer who, what, when, where and why within the first 30 to 40 words.",
        },
        { h3: "3. The body and quotes" },
        {
          p: "Expand on the details in a logical order. Include at least one clear quote from a key person or stakeholder. Avoid jargon and keep sentences short.",
        },
        { h3: "4. The boilerplate" },
        {
          p: "End with a short “About your organisation” paragraph, your website and clear media contact details.",
        },
      ],
    },
    {
      heading: "Writing for readers and search",
      body: [
        { p: "A press release needs to work for people and for search engines." },
        {
          list: [
            "Keep an objective tone. Write in the third person: a release should read like a news article, not an advertisement.",
            "Place your most important keywords in the headline and the first paragraph, and use variations naturally in the body.",
            "Use structure. Bullet points, bold text and clear subheadings make a release easier to scan.",
          ],
        },
      ],
    },
    {
      heading: "Common mistakes to avoid",
      body: [
        {
          list: [
            "Hype and sensationalism. Words like “revolutionary”, “groundbreaking” or “first of its kind” without evidence damage your credibility.",
            "Missing contact information. If a reporter cannot find an email address or phone number for media enquiries, they will move on.",
          ],
        },
      ],
    },
    {
      heading: "What we check before publishing",
      body: [
        {
          list: [
            "A title of 10 to 120 characters and a plain-text summary of 30 to 300 characters.",
            "A body of 50 to 1,500 words, with an industry and a region chosen.",
            "A description (alt text) for every image, for people who cannot see it.",
            "A named media contact with an email address.",
            "Your confirmation that you are authorised to publish the release and that it is accurate.",
          ],
        },
        {
          p: "Our editors also read every release for accuracy, tone and suitability. If anything needs to change, we tell you why.",
        },
      ],
    },
  ],
  cta: {
    heading: "Questions about these guidelines?",
    text: "Our team is happy to explain what we look for.",
    link: { href: "/contact", label: "Contact the team" },
  },
};
