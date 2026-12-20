import type { PageContent } from "./types";

// DRAFT. Copied from the earlier project's Privacy page, with sentences about features that do
// not exist in Phase 1 removed or corrected (billing and payments, invoices, syndication networks,
// news aggregators). Two Phase 1 facts were added from PRD 7 (no tracking scripts; account
// deletion on request). Must be reviewed by the owner or a lawyer before launch.
export const privacy: PageContent = {
  eyebrow: "Legal",
  title: "Privacy policy",
  intro: "How we collect, use and protect your personal information.",
  draftNotice:
    "Draft for review: this text has not yet been checked by a lawyer and may change before launch.",
  layout: "article",
  sections: [
    {
      heading: "1. Introduction",
      body: [
        {
          p: "At The Press Release (“we”, “our” or “us”), we are committed to protecting your privacy. This policy explains how we collect, use and disclose personal information when you use our services.",
        },
      ],
    },
    {
      heading: "2. Information we collect",
      body: [
        {
          p: "We collect information you give us when you create an account, submit a press release or contact us. This includes:",
        },
        {
          list: [
            "Contact information: your name, email address and organisation details, and any phone number you choose to add.",
            "Account information: a securely hashed version of your password (we never store the password itself).",
            "Content: the text, images and details of the press releases you submit.",
          ],
        },
        { p: "We do not use tracking or advertising scripts on this site." },
      ],
    },
    {
      heading: "3. How we use your information",
      body: [
        { p: "We use the information we collect to:" },
        {
          list: [
            "Provide, maintain and improve our publishing services.",
            "Send you emails about your account and your releases, such as confirming your email address or telling you a release was published.",
            "Publish your approved press releases on our website.",
            "Respond to your comments, questions and requests.",
          ],
        },
      ],
    },
    {
      heading: "4. Published content",
      body: [
        {
          p: "When you submit a press release, you acknowledge that its content, which may include personal information such as media contact details, is intended for the public. Once approved it is published on our website, where anyone can read it and search engines may index it. We do not sell your private account information to third parties.",
        },
      ],
    },
    {
      heading: "5. Your choices and contacting us",
      body: [
        {
          p: "You can change your name and password from your account page. To ask about this policy, or to have your account deleted, please contact us.",
        },
      ],
      link: { href: "/contact", label: "Contact us" },
    },
  ],
};
