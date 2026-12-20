import { AccentBar } from "@/components/AccentBar";
import { FilterPills } from "@/components/FilterPills";

/** Title and section links shared by the admin pages. */
export function AdminHeader({
  title,
  intro,
  section,
}: {
  title: string;
  intro?: string;
  section: "releases" | "organisations";
}) {
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <AccentBar />
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        {intro && <p className="text-muted">{intro}</p>}
      </div>
      <FilterPills
        label="Admin sections"
        pills={[
          { href: "/admin", label: "Releases", active: section === "releases" },
          {
            href: "/admin/organisations",
            label: "Organisations",
            active: section === "organisations",
          },
        ]}
      />
    </div>
  );
}
