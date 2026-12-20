import type { Metadata } from "next";
import Link from "next/link";
import { AccentBar } from "@/components/AccentBar";
import { ButtonLink } from "@/components/Button";
import { Eyebrow } from "@/components/Eyebrow";
import { faqGroups, faqIntro } from "@/content/faqs";

export const metadata: Metadata = {
  title: "FAQs",
  description: faqIntro.intro,
  alternates: { canonical: "/faqs" },
};

export default function FaqsPage() {
  return (
    <div className="page-container py-10 sm:py-16">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-10">
          <header className="max-w-3xl space-y-4">
            <div className="flex items-center gap-4">
              <AccentBar />
              <Eyebrow>{faqIntro.eyebrow}</Eyebrow>
            </div>
            <h1 className="text-4xl leading-tight sm:text-5xl">{faqIntro.title}</h1>
            <p className="text-lg text-charcoal sm:text-xl">{faqIntro.intro}</p>
          </header>

          {faqGroups.map((group) => (
            <section
              key={group.heading}
              aria-labelledby={`faq-${group.heading}`}
              className="space-y-3"
            >
              <h2 id={`faq-${group.heading}`} className="text-2xl">
                {group.heading}
              </h2>
              <div className="divide-y divide-line rounded-card border border-line bg-white">
                {group.items.map((item, i) => (
                  <details key={item.q} open={group === faqGroups[0] && i === 0} className="group">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 font-semibold text-navy hover:text-brand [&::-webkit-details-marker]:hidden">
                      {item.q}
                      <span
                        aria-hidden="true"
                        className="shrink-0 text-xl leading-none text-brand group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <div className="space-y-2 px-5 pb-4">
                      <p>{item.a}</p>
                      {item.link && (
                        <p>
                          <Link href={item.link.href}>{item.link.label}</Link>
                        </p>
                      )}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>

        <aside className="space-y-3 self-start rounded-card border border-line bg-surface p-6 lg:sticky lg:top-6">
          <h2 className="text-2xl">Good questions. Straight answers.</h2>
          <p>Need something else?</p>
          <ButtonLink href="/contact">Talk to the team</ButtonLink>
        </aside>
      </div>
    </div>
  );
}
