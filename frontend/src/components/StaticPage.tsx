import Link from "next/link";
import { AccentBar } from "@/components/AccentBar";
import { ButtonLink } from "@/components/Button";
import { Card } from "@/components/Card";
import { Eyebrow } from "@/components/Eyebrow";
import { Notice } from "@/components/Notice";
import type { Block, PageContent, Section } from "@/content/types";

function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-4">
      {blocks.map((b, i) =>
        "p" in b ? (
          <p key={i}>{b.p}</p>
        ) : "h3" in b ? (
          <h3 key={i} className="pt-2 text-xl">
            {b.h3}
          </h3>
        ) : (
          <ul key={i} className="list-disc space-y-2 pl-6">
            {b.list.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

function SectionLink({ link }: { link: NonNullable<Section["link"]> }) {
  return (
    <Link href={link.href} className="inline-flex min-h-11 items-center font-semibold">
      {link.label}
    </Link>
  );
}

/** Header, optional draft notice, sections and closing call to action for the static pages. */
export function StaticPage({ content: c }: { content: PageContent }) {
  return (
    <div className="page-container py-10 sm:py-16">
      <div className="space-y-10">
        <header className="max-w-3xl space-y-4">
          <div className="flex items-center gap-4">
            <AccentBar />
            {c.eyebrow && <Eyebrow>{c.eyebrow}</Eyebrow>}
          </div>
          <h1 className="text-4xl leading-tight sm:text-5xl">{c.title}</h1>
          <p className="text-lg text-charcoal sm:text-xl">{c.intro}</p>
        </header>

        {c.draftNotice && (
          <div className="max-w-3xl">
            <Notice tone="info" title={c.draftNotice} />
          </div>
        )}

        {c.layout === "cards" ? (
          <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {c.sections.map((s) => (
              <li key={s.heading}>
                <Card className="flex h-full flex-col gap-3 p-6">
                  {s.eyebrow && <Eyebrow tone="muted">{s.eyebrow}</Eyebrow>}
                  <h2 className="text-2xl">{s.heading}</h2>
                  <Blocks blocks={s.body} />
                  {s.link && (
                    <div className="mt-auto pt-2">
                      <SectionLink link={s.link} />
                    </div>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <div className="max-w-3xl space-y-10 text-lg leading-relaxed">
            {c.sections.map((s) => (
              <section key={s.heading} className="space-y-4">
                {s.eyebrow && <Eyebrow tone="muted">{s.eyebrow}</Eyebrow>}
                <h2 className="text-2xl sm:text-3xl">{s.heading}</h2>
                <Blocks blocks={s.body} />
                {s.link && <SectionLink link={s.link} />}
              </section>
            ))}
          </div>
        )}

        {c.cta && (
          <section className="flex flex-col gap-5 rounded-card border border-line bg-surface p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl">{c.cta.heading}</h2>
              <p>{c.cta.text}</p>
            </div>
            <ButtonLink href={c.cta.link.href} className="shrink-0">
              {c.cta.link.label}
            </ButtonLink>
          </section>
        )}
      </div>
    </div>
  );
}
