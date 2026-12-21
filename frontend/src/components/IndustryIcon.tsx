// One simple line icon per industry (inline SVG, no icon library). Decorative: the industry
// name is always shown next to it. Unknown slugs get the "other" icon.

const paths: Record<string, string> = {
  "agriculture-and-forestry":
    "M12 21V10M12 10c0-4 3-6 7-6 0 4-3 6-7 6zM12 13c0-3-2.5-5-6-5 0 3.5 2.5 5 6 5z",
  "arts-culture-and-media":
    "M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5S14 15 15.5 15H18a3 3 0 0 0 3-3 9 9 0 0 0-9-9zM7.5 11.5h.01M10 7.5h.01M15 8h.01",
  "construction-and-property": "M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6",
  education: "M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6",
  "energy-and-utilities": "M13 2L4 14h7l-1 8 9-12h-7z",
  "finance-and-insurance": "M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18",
  "food-and-beverage": "M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 0-3 2.5-3 6s1 4 3 4v8",
  "government-and-public-sector": "M4 21h16M6 21V11M10 21V11M14 21V11M18 21V11M3 11h18L12 4z",
  "health-and-wellbeing":
    "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10zM9 11h6M12 8v6",
  "hospitality-and-tourism": "M3 18h18M5 18a7 7 0 0 1 14 0M12 8V6M10 6h4",
  manufacturing: "M3 21V11l6 3V11l6 3V7l6 3v11zM7 18h2M12 18h2M17 18h1",
  "non-profit-and-community":
    "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 20a5.5 5.5 0 0 1 11 0M14 15a5 5 0 0 1 7.5 4.5",
  "retail-and-e-commerce":
    "M4 7h16l-1.5 12a2 2 0 0 1-2 1.8h-9a2 2 0 0 1-2-1.8zM9 7V5a3 3 0 0 1 6 0v2",
  "science-and-research":
    "M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 15h10",
  "sport-and-recreation":
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3.6 9c3 1.5 6.5 1 8.4-1.5S16 3.5 16 3.5M20.4 15c-3-1.5-6.5-1-8.4 1.5S8 20.5 8 20.5",
  "technology-and-software": "M4 5h16v11H4zM2 20h20M9 9l-2 2 2 2M15 9l2 2-2 2",
  "transport-and-logistics":
    "M2 7h11v9H2zM13 10h4l3 3v3h-7M6.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM16.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  other: "M4 6h16M4 12h16M4 18h10",
};

export function IndustryIcon({ slug, className = "size-6" }: { slug: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={paths[slug] ?? paths.other} />
    </svg>
  );
}
