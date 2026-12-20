import type { Metadata } from "next";
import { StaticPage } from "@/components/StaticPage";
import { pricing } from "@/content/pricing";

export const metadata: Metadata = {
  title: "Pricing",
  description: pricing.intro,
  alternates: { canonical: "/pricing" },
};

export default function Page() {
  return <StaticPage content={pricing} />;
}
