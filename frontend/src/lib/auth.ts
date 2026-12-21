// Server-only: next/headers cannot be imported into client components.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiGet } from "@/lib/api";
import { loginUrl } from "@/lib/portals";
import type { User } from "@/lib/types";

export const SESSION_COOKIE = "tpr_session";

async function sessionHeaders(): Promise<HeadersInit | null> {
  const session = (await cookies()).get(SESSION_COOKIE);
  return session ? { cookie: `${SESSION_COOKIE}=${session.value}` } : null;
}

/** For server components on logged-in pages: forwards the session cookie to the backend. */
export async function getCurrentUser(): Promise<User | null> {
  const headers = await sessionHeaders();
  if (!headers) return null;
  try {
    const { user } = await apiGet<{ user: User | null }>("/auth/me", { headers, noStore: true });
    return user;
  } catch {
    return null;
  }
}

/** GET a logged-in API route from a server component. Throws ApiError (404s included). */
export async function serverGet<T>(path: string): Promise<T> {
  return apiGet<T>(path, { headers: (await sessionHeaders()) ?? undefined, noStore: true });
}

/**
 * For publisher pages: sends visitors to log in (and back), other roles to their account page.
 * The backend enforces the same rule on every route; this only picks the right page to show.
 */
export async function requirePublisher(next: string) {
  const user = await getCurrentUser();
  if (!user) redirect(loginUrl(next, "publisher"));
  if (user.role !== "PUBLISHER" || !user.organisation) redirect("/account");
  return user as User & { organisation: NonNullable<User["organisation"]> };
}

/** For admin pages: visitors go to log in (and back), other roles to their account page. */
export async function requireAdmin(next: string) {
  const user = await getCurrentUser();
  if (!user) redirect(loginUrl(next, "admin"));
  if (user.role !== "ADMIN") redirect("/account");
  return user;
}
