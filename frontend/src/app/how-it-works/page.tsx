import type { Metadata } from "next";
import { StaticPage } from "@/components/StaticPage";
import { howItWorks } from "@/content/how-it-works";

export const metadata: Metadata = {
  title: "How it works",
  description: howItWorks.intro,
  alternates: { canonical: "/how-it-works" },
};

export default function Page() {
  return <StaticPage content={howItWorks} />;
}
