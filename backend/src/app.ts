import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { prisma } from "./db/prisma.js";
import { loadUser } from "./middleware/auth.js";
import { errorHandler, notFound } from "./middleware/error.js";
import { checkOrigin, isAllowedOrigin } from "./middleware/origin.js";
import { rateLimits } from "./middleware/rateLimit.js";
import { adminRouter } from "./routes/admin.routes.js";
import { authRouter } from "./routes/auth.routes.js";
import { contactRouter } from "./routes/contact.routes.js";
import { meRouter } from "./routes/me.routes.js";
import { organisationRouter, releaseRouter } from "./routes/publisher.routes.js";
import { publicRouter } from "./routes/public.routes.js";
import { uploadRouter } from "./routes/upload.routes.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1); // Render puts one proxy in front of the app

  app.use(helmet());
  // The browser talks to the frontend origin (Next.js rewrites /api/*); CORS is a safety net.
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || isAllowedOrigin(origin)),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(checkOrigin);
  app.use("/api", rateLimits.general);
  app.use(loadUser);

  app.get("/api/health", async (_req, res) => {
    let database: "ok" | "error" = "ok";
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch (err) {
      console.error("Health check: database query failed", err);
      database = "error";
    }
    const ok = database === "ok";
    res.status(ok ? 200 : 503).json({
      status: ok ? "ok" : "error",
      database,
      time: new Date().toISOString(),
    });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/me", meRouter);
  app.use("/api/public", publicRouter);
  app.use("/api/organisation", organisationRouter);
  app.use("/api/releases", releaseRouter);
  app.use("/api/uploads", uploadRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/contact", contactRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
