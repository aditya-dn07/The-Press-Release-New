// Source: the earlier project's FAQs page. Rewritten where it mentioned RSS feeds. The other
// questions describe how Phase 1 works (PRD sections 4 and 5).
export type FaqGroup = {
  heading: string;
  items: { q: string; a: string; link?: { href: string; label: string } }[];
};

export const faqIntro = {
  eyebrow: "Frequently asked questions",
  title: "A little more clarity.",
  intro: "Answers to common questions about reading, discovering and sharing announcements.",
};

export const faqGroups: FaqGroup[] = [
  {
    heading: "Reading",
    items: [
      {
        q: "Do I need an account to read?",
        a: "No. Anyone can read, search and share the public archive.",
      },
      {
        q: "Where can I find new releases?",
        a: "The homepage shows featured and latest releases, and the archive lists every release with the newest first. You can filter it by industry, region and date.",
        link: { href: "/releases", label: "Latest releases" },
      },
      {
        q: "What is the shortlist?",
        a: "A personal list of releases you want to come back to. Create a free reader account, then use the Save button on any release.",
      },
      {
        q: "Why does a saved release say “No longer available”?",
        a: "The release has been taken down since you saved it. You can remove it from your shortlist.",
      },
    ],
  },
  {
    heading: "Publishing",
    items: [
      {
        q: "Can I submit an announcement?",
        a: "Yes. Register as a publisher to access your dashboard and prepare an announcement for editorial review. Packages and prices will be announced later.",
        link: { href: "/how-it-works", label: "How publishing works" },
      },
      {
        q: "Why can I not submit yet?",
        a: "You need to confirm your email address, and our team needs to verify your organisation. You can write and save drafts in the meantime.",
      },
      {
        q: "What happens if my release is not approved?",
        a: "We email you the reason. You can edit the release and submit it again.",
      },
      {
        q: "Can I change a release after it is published?",
        a: "Published releases cannot be edited. You can duplicate it as a new draft, or contact us if it needs to be taken down.",
        link: { href: "/contact?topic=unpublish", label: "Ask us to unpublish a release" },
      },
    ],
  },
  {
    heading: "Your account",
    items: [
      {
        q: "Can one account be both a reader and a publisher?",
        a: "Not at the moment. Each account has one type, so please use a different email address for each.",
      },
      {
        q: "How do I delete my account?",
        a: "Send us a request through the contact form and we will take care of it.",
        link: { href: "/contact?topic=delete", label: "Request account deletion" },
      },
    ],
  },
];
