// Each role has its own login portal (PRD 4.1). One place for their addresses and wording.

export type Portal = "reader" | "publisher" | "admin";

export const portals = {
  reader: {
    label: "Reader login",
    loginHref: "/login",
    registerHref: "/register",
    home: "/",
  },
  publisher: {
    label: "Publisher login",
    loginHref: "/publisher/login",
    registerHref: "/publisher/register",
    home: "/dashboard",
  },
  admin: {
    label: "Admin login",
    loginHref: "/admin/login",
    registerHref: null,
    home: "/admin/overview",
  },
} as const satisfies Record<
  Portal,
  { label: string; loginHref: string; registerHref: string | null; home: string }
>;

/** Reads a ?portal= value; anything else counts as the reader portal. */
export function portalFrom(value: string | string[] | undefined): "reader" | "publisher" {
  return (Array.isArray(value) ? value[0] : value) === "publisher" ? "publisher" : "reader";
}

/** The login page that protects a path (proxy.ts and server pages use the same rule). */
export function loginPortalFor(pathname: string): Portal {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "admin";
  if (
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname.startsWith("/publisher/")
  )
    return "publisher";
  return "reader";
}

/** `/login?next=…` for the right portal. `next` is kept only when it is not the home page. */
export function loginUrl(next: string, portal: Portal = loginPortalFor(next.split("?")[0])) {
  const base = portals[portal].loginHref;
  return next && next !== "/" ? `${base}?next=${encodeURIComponent(next)}` : base;
}

/** Adds ?next= to a link when there is somewhere to come back to. */
export function withNext(href: string, next: string) {
  return next && next !== "/" ? `${href}?next=${encodeURIComponent(next)}` : href;
}
