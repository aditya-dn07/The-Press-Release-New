import type { Metadata } from "next";
import { StaticPage } from "@/components/StaticPage";
import { whyUs } from "@/content/why-us";

export const metadata: Metadata = {
  title: "Why us",
  description: whyUs.intro,
  alternates: { canonical: "/why-us" },
};

export default function Page() {
  return <StaticPage content={whyUs} />;
}
