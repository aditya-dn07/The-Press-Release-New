import type { ErrorRequestHandler, RequestHandler } from "express";
import { MulterError } from "multer";
import { ZodError } from "zod";
import { limits } from "../config/limits.js";

/**
 * One error format for the whole API (TRD section 12):
 * { "error": { "code": "VALIDATION_ERROR", "message": "Human readable", "fields": { "title": "Too short" } } }
 */
export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (req, _res, next) => {
  next(new AppError(404, "NOT_FOUND", `No route for ${req.method} ${req.path}`));
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, ...(err.fields && { fields: err.fields }) },
    });
    return;
  }

  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "_";
      fields[key] ??= issue.message;
    }
    res.status(400).json({
      error: { code: "VALIDATION_ERROR", message: "Some fields are invalid", fields },
    });
    return;
  }

  // Upload problems found by multer (TRD 9).
  if (err instanceof MulterError) {
    const tooLarge = err.code === "LIMIT_FILE_SIZE";
    res.status(tooLarge ? 413 : 400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "The image cannot be used",
        fields: {
          file: tooLarge
            ? `The image must be ${limits.image.maxBytes / 1024 / 1024} MB or smaller.`
            : "Send one image in the field named file.",
        },
      },
    });
    return;
  }

  // Malformed JSON body or body too large (thrown by express.json()).
  if (err && typeof err === "object" && "type" in err) {
    if (err.type === "entity.parse.failed") {
      res
        .status(400)
        .json({ error: { code: "INVALID_JSON", message: "Request body is not valid JSON" } });
      return;
    }
    if (err.type === "entity.too.large") {
      res
        .status(413)
        .json({ error: { code: "PAYLOAD_TOO_LARGE", message: "Request body is too large" } });
      return;
    }
  }

  // The database could not be reached (a sleeping or unavailable Neon compute): say so with a
  // 503, so clients can show "waking up" and retry, instead of a generic 500.
  if (isDatabaseUnavailable(err)) {
    console.error("Database unavailable:", (err as { code?: string }).code ?? err);
    res.status(503).json({
      error: {
        code: "DATABASE_UNAVAILABLE",
        message: "The service is starting up. Please try again in a moment.",
      },
    });
    return;
  }

  console.error(err);
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong" } });
};

/** Prisma errors that mean "cannot reach the database right now" (not a bug in the request). */
const UNAVAILABLE_CODES = new Set(["P1001", "P1002", "P1017", "P2024", "P2028"]);
function isDatabaseUnavailable(err: unknown) {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof err.code === "string" &&
    UNAVAILABLE_CODES.has(err.code)
  );
}
