import type { PageContent } from "./types";

// DRAFT. Copied from the earlier project's Terms page, with sentences about features that do not
// exist in Phase 1 removed (refunds, distribution to partner networks). Must be reviewed by the
// owner or a lawyer before launch (PRD 4.7 and 11).
export const terms: PageContent = {
  eyebrow: "Legal",
  title: "Terms and conditions",
  intro: "Please read these terms carefully before using our publishing services.",
  draftNotice:
    "Draft for review: this text has not yet been checked by a lawyer and may change before launch.",
  layout: "article",
  sections: [
    {
      heading: "1. Agreement to terms",
      body: [
        {
          p: "By accessing our website and using our publishing services, you agree to be bound by these terms. If you do not agree with any part of them, please do not use this site.",
        },
      ],
    },
    {
      heading: "2. Content submission guidelines",
      body: [
        { p: "When you submit a press release, you confirm that:" },
        {
          list: [
            "The content is factually accurate and does not contain misleading information.",
            "You hold the necessary rights, licences or permissions to publish the text, images and quotes provided.",
            "The content is not defamatory or discriminatory and does not promote illegal activities.",
          ],
        },
        {
          p: "We may reject or remove any submission that does not follow our editorial guidelines.",
        },
      ],
    },
    {
      heading: "3. Service limitations",
      body: [
        {
          p: "We cannot guarantee specific rankings on third-party search engines or coverage by independent journalists, as those decisions are outside our control.",
        },
      ],
    },
    {
      heading: "4. Limitation of liability",
      body: [
        {
          p: "The Press Release is not liable for any direct, indirect, incidental or consequential damages resulting from the use of, or inability to use, our services, or from the publication of content submitted by users.",
        },
      ],
    },
  ],
};
