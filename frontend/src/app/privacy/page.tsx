import type { Metadata } from "next";
import { StaticPage } from "@/components/StaticPage";
import { privacy } from "@/content/privacy";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: privacy.intro,
  alternates: { canonical: "/privacy" },
  // Draft text (see the notice on the page): kept out of search results until reviewed.
  robots: { index: false, follow: true },
};

export default function Page() {
  return <StaticPage content={privacy} />;
}
