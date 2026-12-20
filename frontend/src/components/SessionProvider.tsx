"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@/lib/types";

type Session = {
  user: User | null;
  loading: boolean;
  /** Re-reads the session from the backend (after login, logout or a profile change). */
  refresh: () => Promise<void>;
};

const SessionContext = createContext<Session>({
  user: null,
  loading: true,
  refresh: async () => {},
});

/**
 * Loads the logged-in user in the browser, so public pages stay cacheable on the server
 * (reading cookies during server rendering would make every page dynamic).
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Only the newest request may update state, so a slow earlier check (e.g. the one started on
  // page load) cannot overwrite the result of a refresh made after login or verification.
  const latestRequest = useRef(0);

  const refresh = useCallback(async () => {
    const requestId = ++latestRequest.current;
    let next: User | null = null;
    try {
      const res = await fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" });
      const body = res.ok ? await res.json() : { user: null };
      next = body.user ?? null;
    } catch {
      next = null;
    }
    if (requestId !== latestRequest.current) return;
    setUser(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <SessionContext.Provider value={{ user, loading, refresh }}>{children}</SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);
