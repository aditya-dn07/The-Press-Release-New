// Fetch helpers. Server components call the backend directly (API_URL); the browser uses the
// same-origin /api/* path, which next.config.mjs rewrites to the backend.

// Render's free tier sleeps, so the first request can be slow (TRD section 4.2).
const TIMEOUT_MS = 30_000;

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

function baseUrl() {
  if (typeof window !== "undefined") return "";
  return process.env.API_URL ?? "http://localhost:4000";
}

/** A message for responses without the API's JSON error (a proxy or gateway answered). */
function fallbackMessage(status: number) {
  if (status === 429) return "Too many attempts. Please wait a few minutes and try again.";
  if (status === 502 || status === 503 || status === 504)
    return "We could not reach the server. It may be waking up; please try again in a moment.";
  if (status >= 500) return "The server had a problem. Please try again in a moment.";
  return "Something went wrong. Please try again.";
}

async function toApiError(res: Response): Promise<ApiError> {
  const body = await res.json().catch(() => null);
  return new ApiError(
    res.status,
    body?.error?.code ?? (res.status === 429 ? "RATE_LIMITED" : "HTTP_ERROR"),
    body?.error?.message ?? fallbackMessage(res.status),
    body?.error?.fields ?? {},
  );
}

type GetOptions = { revalidate?: number | false; headers?: HeadersInit; noStore?: boolean };

export async function apiGet<T>(path: string, options: GetOptions = {}): Promise<T> {
  const res = await fetch(`${baseUrl()}/api${path}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: options.headers,
    ...(options.noStore
      ? { cache: "no-store" as const }
      : options.revalidate === undefined
        ? {}
        : { next: { revalidate: options.revalidate } }),
  });
  if (!res.ok) throw await toApiError(res);
  return (await res.json()) as T;
}

/** Browser-side POST/PATCH/PUT/DELETE with a JSON body. Throws ApiError with per-field messages. */
export async function apiSend<T = unknown>(
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "We could not reach the server. It may be waking up; please try again in a moment.",
    );
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
