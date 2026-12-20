import { ApiError, apiGet } from "@/lib/api";

// Server-side reads of the public API (TRD 4.2): lists revalidate every 60 s, release pages
// every 300 s. A failure that is not a 404 usually means the hosted backend is waking up.

export const LIST_REVALIDATE = 60;
export const PAGE_REVALIDATE = 300;

export type Loaded<T> = { ok: true; data: T } | { ok: false; notFound: boolean };

export async function loadPublic<T>(path: string, revalidate: number): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await apiGet<T>(path, { revalidate }) };
  } catch (err) {
    const notFound = err instanceof ApiError && err.status === 404;
    if (!notFound) console.error(`Public API ${path} failed:`, err);
    return { ok: false, notFound };
  }
}
