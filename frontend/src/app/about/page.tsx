import type { Metadata } from "next";
import { StaticPage } from "@/components/StaticPage";
import { about } from "@/content/about";

export const metadata: Metadata = {
  title: "About us",
  description: about.intro,
  alternates: { canonical: "/about" },
  // Draft text (see the notice on the page): kept out of search results until reviewed.
  robots: { index: false, follow: true },
};

export default function Page() {
  return <StaticPage content={about} />;
}
