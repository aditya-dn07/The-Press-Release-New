// Display copies of backend/src/config/limits.ts (PRD 6.1), used for hints and counters only.
// The backend validates every value; change both files together.
export const releaseLimits = {
  title: { min: 10, max: 120 },
  summary: { min: 30, max: 300 },
  bodyWords: { min: 50, max: 1500 },
  city: 80,
  byline: 100,
  boilerplate: 600,
  imageAlt: 200,
  imageCaption: 300,
  name: 100,
  phone: 40,
  organisationDescription: 500,
} as const;
