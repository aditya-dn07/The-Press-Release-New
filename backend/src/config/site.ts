// Site settings the backend needs (PRD 9). The frontend has its own copy in src/lib/config.ts.
export const siteSettings = {
  defaultCountry: "NZ",
  timezone: "Pacific/Auckland", // dates are stored in UTC and filtered by day in this zone
} as const;
