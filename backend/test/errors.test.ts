import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { AppError, errorHandler } from "../src/middleware/error.js";

// One error format (TRD 12), and "database unreachable" reported as 503 rather than a 500.
const app = express();
app.get("/app-error", () => {
  throw new AppError(409, "RELEASE_LOCKED", "Locked");
});
app.get("/db-down", () => {
  throw Object.assign(new Error("Can't reach database server"), { code: "P1001" });
});
app.get("/bug", () => {
  throw new Error("boom");
});
app.use(errorHandler);

describe("error handler", () => {
  it("keeps the status and code of an AppError", async () => {
    const res = await request(app).get("/app-error");
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { code: "RELEASE_LOCKED", message: "Locked" } });
  });

  it("answers 503 DATABASE_UNAVAILABLE when the database cannot be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await request(app).get("/db-down");
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("DATABASE_UNAVAILABLE");
  });

  it("hides the details of unexpected errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await request(app).get("/bug");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: "INTERNAL_ERROR", message: "Something went wrong" },
    });
  });
});
