// Readable addresses (PRD 4.2, Change 3). The backend makes the slugs and the "{title}-{code}"
// references; the frontend only puts them together.

/** Public release page: /releases/{organisation-slug}/{release-slug}. */
export const publicReleaseHref = (organisationSlug: string, slug: string) =>
  `/releases/${encodeURIComponent(organisationSlug)}/${encodeURIComponent(slug)}`;

/** Publisher's edit page for a release reference "{title-slug}-{code}". */
export const editReleaseHref = (ref: string) => `/dashboard/releases/${ref}/edit`;

/** Admin review page for a release reference "{title-slug}-{code}". */
export const reviewReleaseHref = (ref: string) => `/admin/releases/${ref}`;
