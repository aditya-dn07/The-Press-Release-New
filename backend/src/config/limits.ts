// Limits in one place (PRD 6.1, TRD 7 and 9). Change a number here and every check follows.

export const limits = {
  password: { min: 10, max: 128 },
  name: { max: 100 },
  organisationName: { min: 2, max: 120 },
  organisationDescription: { max: 500 },
  website: { max: 200 },
  email: { max: 254 },
  phone: { max: 40 },

  release: {
    title: { min: 10, max: 120 },
    summary: { min: 30, max: 300 },
    bodyWords: { min: 50, max: 1500 },
    city: { max: 80 },
    byline: { max: 100 },
    boilerplate: { max: 600 },
  },

  richText: {
    maxNodes: 5000, // a 1,500-word release uses a few hundred
    maxDepth: 12, // doc > list > item > list > item > paragraph > text is 7
    maxTextLength: 20_000, // characters in one text node
  },

  image: {
    maxBytes: 5 * 1024 * 1024,
    maxDimension: 6000, // pixels on the longest side
    types: ["image/jpeg", "image/png", "image/webp"],
    alt: { max: 200 },
    caption: { max: 300 },
  },
} as const;

export const SESSION_DAYS = 7;
export const BCRYPT_COST = 12;
export const VERIFY_TOKEN_HOURS = 24;
export const RESET_TOKEN_HOURS = 1;
export const UPLOADS_PER_HOUR = 30;
export const SHORTLIST_MAX = 500; // PRD FR-22
