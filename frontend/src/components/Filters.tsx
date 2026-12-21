import Link from "next/link";
import { Button } from "@/components/Button";
import { FilterPanel } from "@/components/FilterPanel";
import { Field, Input, Select } from "@/components/Field";
import type { Taxonomy } from "@/lib/types";

export type ArchiveFilters = {
  q: string;
  industry: string;
  region: string;
  from: string;
  to: string;
  sort: "newest" | "oldest";
};

/**
 * Archive search and filters (FR-11). A plain GET form, so the filters live in the URL, results
 * can be shared, and it works before JavaScript loads. Enter in the search box submits.
 */
export function Filters({ values, taxonomy }: { values: ArchiveFilters; taxonomy: Taxonomy }) {
  const active =
    [values.industry, values.region, values.from, values.to].filter(Boolean).length +
    (values.sort === "oldest" ? 1 : 0);
  return (
    <form
      action="/releases"
      method="get"
      role="search"
      aria-label="Search releases"
      className="space-y-4 rounded-card border border-line bg-white p-4 shadow-card sm:p-5"
    >
      <Field label="Search">
        {({ id }) => (
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              id={id}
              name="q"
              type="search"
              defaultValue={values.q}
              maxLength={200}
              placeholder="Organisation, topic or keyword"
              className="sm:flex-1"
            />
            <Button type="submit">Search</Button>
          </div>
        )}
      </Field>
      <FilterPanel active={active}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Industry">
            {({ id }) => (
              <Select id={id} name="industry" defaultValue={values.industry}>
                <option value="">All industries</option>
                {taxonomy.industries.map((i) => (
                  <option key={i.slug} value={i.slug}>
                    {i.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Region">
            {({ id }) => (
              <Select id={id} name="region" defaultValue={values.region}>
                <option value="">All regions</option>
                {taxonomy.regions.map((r) => (
                  <option key={r.slug} value={r.slug}>
                    {r.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Published from">
            {({ id }) => <Input id={id} name="from" type="date" defaultValue={values.from} />}
          </Field>
          <Field label="Published to">
            {({ id }) => <Input id={id} name="to" type="date" defaultValue={values.to} />}
          </Field>
          <Field label="Sort">
            {({ id }) => (
              <Select id={id} name="sort" defaultValue={values.sort}>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </Select>
            )}
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="submit" variant="secondary">
            Apply filters
          </Button>
          <Link
            href="/releases"
            className="inline-flex min-h-11 items-center px-2 text-sm font-semibold"
          >
            Clear all
          </Link>
        </div>
      </FilterPanel>
    </form>
  );
}
