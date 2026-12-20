import type { Metadata } from "next";
import { StaticPage } from "@/components/StaticPage";
import { editorialGuidelines } from "@/content/editorial-guidelines";

export const metadata: Metadata = {
  title: "Editorial guidelines",
  description: editorialGuidelines.intro,
  alternates: { canonical: "/editorial-guidelines" },
};

export default function Page() {
  return <StaticPage content={editorialGuidelines} />;
}
