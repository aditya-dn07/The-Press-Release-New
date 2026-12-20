import type { Metadata } from "next";
import { StaticPage } from "@/components/StaticPage";
import { terms } from "@/content/terms";

export const metadata: Metadata = {
  title: "Terms and conditions",
  description: terms.intro,
  alternates: { canonical: "/terms" },
  // Draft text (see the notice on the page): kept out of search results until reviewed.
  robots: { index: false, follow: true },
};

export default function Page() {
  return <StaticPage content={terms} />;
}
