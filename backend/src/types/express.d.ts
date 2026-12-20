import type { AuthUser } from "../services/auth.service.js";

declare global {
  namespace Express {
    interface Request {
      /** Set by loadUser on every request: the logged-in user, or null. */
      user: AuthUser | null;
    }
  }
}

export {};
