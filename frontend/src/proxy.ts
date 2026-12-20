import { NextResponse, type NextRequest } from "next/server";

// Next.js 16 calls this file proxy.ts (formerly middleware.ts). It only checks that a session
// cookie exists; the backend decides whether the session and role are valid (TRD 7.3).
export function proxy(request: NextRequest) {
  if (request.cookies.has("tpr_session")) return NextResponse.next();
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/account/:path*", "/dashboard/:path*", "/admin/:path*", "/shortlist/:path*"],
};
