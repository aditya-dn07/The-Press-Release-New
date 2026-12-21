import { NextResponse, type NextRequest } from "next/server";
import { loginUrl } from "@/lib/portals";
import { publicReleaseHref } from "@/lib/urls";

// Next.js 16 calls this file proxy.ts (formerly middleware.ts). Two jobs:
// 1. Logged-out visitors on protected pages go to their portal's login page (PRD 4.1), with
//    ?next= to come back. It only checks that a session cookie exists; the backend decides
//    whether the session and role are valid (TRD 7.3).
// 2. Old one-part release addresses (/releases/{slug}, before Change 3) answer 301 with the
//    new /releases/{organisation}/{slug} address.

/** Login and register pages inside protected folders stay public. */
const PUBLIC_PATHS = new Set(["/admin/login", "/publisher/login", "/publisher/register"]);

const LEGACY_RELEASE = /^\/releases\/([a-z0-9-]{1,120})\/?$/;

async function legacyRedirect(request: NextRequest, slug: string) {
  const api = process.env.API_URL ?? "http://localhost:4000";
  try {
    const res = await fetch(`${api}/api/public/legacy-releases/${slug}`, {
      signal: AbortSignal.timeout(10_000),
      next: { revalidate: 300 },
    });
    if (res.ok) {
      const target = (await res.json()) as { organisationSlug: string; slug: string };
      const url = new URL(publicReleaseHref(target.organisationSlug, target.slug), request.url);
      url.search = request.nextUrl.search; // keeps ?save= from a Save button, for example
      return NextResponse.redirect(url, 301);
    }
  } catch {
    // Backend asleep or unreachable: fall through to the normal "not found" page.
  }
  return NextResponse.next();
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const legacy = LEGACY_RELEASE.exec(pathname);
  if (legacy) return legacyRedirect(request, legacy[1]);

  if (PUBLIC_PATHS.has(pathname) || request.cookies.has("tpr_session")) {
    return NextResponse.next();
  }
  return NextResponse.redirect(new URL(loginUrl(pathname + search), request.url));
}

export const config = {
  matcher: [
    "/account/:path*",
    "/dashboard/:path*",
    "/admin/:path*",
    "/shortlist/:path*",
    "/publisher/:path*",
    "/releases/:slug",
  ],
};
