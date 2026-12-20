"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Notice } from "@/components/Notice";
import { useSession } from "@/components/SessionProvider";
import { ApiError, apiSend } from "@/lib/api";

type Shortlist = {
  /** Saved release ids, or null while unknown (logged out or still loading). */
  saved: Set<string> | null;
  save: (releaseId: string) => Promise<void>;
  remove: (releaseId: string) => Promise<void>;
};

const ShortlistContext = createContext<Shortlist>({
  saved: null,
  save: async () => {},
  remove: async () => {},
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The URL a logged-out visitor is sent to: log in, then come back here and save (FR-21). */
export function loginToSaveHref(path: string, releaseId: string) {
  const url = new URL(path, "http://x");
  url.searchParams.set("save", releaseId);
  return `/login?next=${encodeURIComponent(url.pathname + url.search)}`;
}

/**
 * Knows which releases the logged-in user has saved, so every Save button shows the right state
 * from one request. After the login round trip it saves the release named in `?save=`.
 */
export function ShortlistProvider({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  // Saved ids together with the user they belong to, so a logout or user switch never shows
  // someone else's state.
  const [loaded, setLoaded] = useState<{ userId: string; ids: Set<string> } | null>(null);
  const saved = user && loaded?.userId === user.id ? loaded.ids : null;
  const setSaved = useCallback(
    (update: (ids: Set<string>) => Set<string>) =>
      setLoaded((l) => (l ? { ...l, ids: update(new Set(l.ids)) } : l)),
    [],
  );
  // Shown on the page where the pending save happened, until the visitor moves on.
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    text: string;
    path: string;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetch("/api/me/shortlist/ids", { credentials: "same-origin", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { ids: [] }))
      .then((body: { ids: string[] }) => {
        if (!cancelled) setLoaded({ userId: user.id, ids: new Set(body.ids) });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ userId: user.id, ids: new Set() });
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const save = useCallback(
    async (releaseId: string) => {
      await apiSend("PUT", `/me/shortlist/${releaseId}`);
      setSaved((ids) => ids.add(releaseId));
    },
    [setSaved],
  );

  const remove = useCallback(
    async (releaseId: string) => {
      await apiSend("DELETE", `/me/shortlist/${releaseId}`);
      setSaved((ids) => {
        ids.delete(releaseId);
        return ids;
      });
    },
    [setSaved],
  );

  // Back from logging in with ?save=<id>: save it, then tidy the address.
  const handledSave = useRef<string | null>(null);
  const ready = saved !== null;
  useEffect(() => {
    if (!user || !ready) return; // wait for the saved ids, so the button state is right after
    const params = new URLSearchParams(window.location.search);
    const pending = params.get("save");
    if (!pending || handledSave.current === pending) return;
    handledSave.current = pending;
    params.delete("save");
    const clean = `${pathname}${params.size ? `?${params}` : ""}`;
    if (!UUID.test(pending)) {
      router.replace(clean, { scroll: false });
      return;
    }
    apiSend("PUT", `/me/shortlist/${pending}`)
      .then(() => setSaved((ids) => ids.add(pending)))
      .then(() => setNotice({ tone: "success", text: "Saved to your shortlist.", path: pathname }))
      .catch((err) =>
        setNotice({
          tone: "error",
          text: err instanceof ApiError ? err.message : "The release could not be saved.",
          path: pathname,
        }),
      )
      .finally(() => router.replace(clean, { scroll: false }));
  }, [user, ready, pathname, router, setSaved]);

  return (
    <ShortlistContext.Provider value={{ saved, save, remove }}>
      {notice && notice.path === pathname && (
        <div className="page-container pt-4">
          <Notice tone={notice.tone} title={notice.text}>
            {notice.tone === "success" && (
              <Link href="/shortlist" className="font-semibold">
                View your shortlist
              </Link>
            )}
          </Notice>
        </div>
      )}
      {children}
    </ShortlistContext.Provider>
  );
}

export const useShortlist = () => useContext(ShortlistContext);
