import { Router, type RequestHandler, type Response } from "express";
import { RESET_TOKEN_HOURS, VERIFY_TOKEN_HOURS } from "../config/limits.js";
import { prisma } from "../db/prisma.js";
import { Prisma, type Role } from "../generated/prisma/client.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import { rateLimits } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import {
  SESSION_COOKIE,
  authUserSelect,
  checkDummyPassword,
  checkPassword,
  clearSessionCookieOptions,
  consumeEmailToken,
  createEmailToken,
  hashPassword,
  sessionCookieOptions,
  signSession,
  toAuthUser,
} from "../services/auth.service.js";
import { adminPasswordManaged } from "../services/admin-account.js";
import { sendResetPassword, sendVerifyEmail } from "../services/email.service.js";
import { uniqueSlug } from "../services/slug.js";
import {
  forgotPasswordSchema,
  loginSchema,
  registerPublisherSchema,
  registerReaderSchema,
  type Portal,
  resetPasswordSchema,
  tokenSchema,
} from "../validators/auth.js";
import type { z } from "zod";

export const authRouter = Router();

function startSession(res: Response, userId: string) {
  res.cookie(SESSION_COOKIE, signSession(userId), sessionCookieOptions);
}

const accountPortal = (role: Role) => (role === "PUBLISHER" ? "publisher" : "reader");

async function sendVerification(user: { id: string; email: string; name: string; role: Role }) {
  const token = await createEmailToken(user.id, "VERIFY_EMAIL", VERIFY_TOKEN_HOURS);
  return sendVerifyEmail({ email: user.email, name: user.name }, token, accountPortal(user.role));
}

type RegisterInput =
  | ({ role: "READER" } & z.infer<typeof registerReaderSchema>)
  | ({ role: "PUBLISHER" } & z.infer<typeof registerPublisherSchema>);

/** Creates the user (and a publisher's organisation) in one transaction, then logs them in. */
async function register(res: Response, input: RegisterInput) {
  const passwordHash = await hashPassword(input.password);

  let userId: string;
  try {
    userId = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email: input.email, name: input.name, passwordHash, role: input.role },
      });
      if (input.role === "PUBLISHER") {
        const slug = await uniqueSlug(input.organisationName, async (s) =>
          Boolean(await tx.organisation.findUnique({ where: { slug: s }, select: { id: true } })),
        );
        await tx.organisation.create({
          data: {
            ownerId: user.id,
            name: input.organisationName,
            slug,
            website: input.organisationWebsite || null,
            contactName: input.name,
            contactEmail: input.email,
          },
        });
      }
      return user.id;
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError(409, "EMAIL_TAKEN", "An account with this email already exists", {
        email: "An account with this email already exists. Try logging in instead.",
      });
    }
    throw err;
  }

  const row = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: authUserSelect,
  });
  const verificationEmailSent = await sendVerification(row);
  startSession(res, userId);
  res.status(201).json({ user: toAuthUser(row), verificationEmailSent });
}

// FR-01, FR-03: one register endpoint per portal. There is no admin registration (TRD 7.5).
authRouter.post(
  "/register/reader",
  rateLimits.register,
  validateBody(registerReaderSchema),
  async (req, res) => {
    await register(res, { role: "READER", ...(req.body as z.infer<typeof registerReaderSchema>) });
  },
);

authRouter.post(
  "/register/publisher",
  rateLimits.register,
  validateBody(registerPublisherSchema),
  async (req, res) => {
    await register(res, {
      role: "PUBLISHER",
      ...(req.body as z.infer<typeof registerPublisherSchema>),
    });
  },
);

const portalRole: Record<Portal, Role> = {
  reader: "READER",
  publisher: "PUBLISHER",
  admin: "ADMIN",
};

const invalidCredentials = () =>
  new AppError(401, "INVALID_CREDENTIALS", "The email or password is incorrect");

const notRegistered = (portal: "reader" | "publisher" | "admin") =>
  new AppError(
    401,
    "NOT_REGISTERED",
    portal === "publisher"
      ? "You are not registered yet. Check the email address, or create a publisher account."
      : "You are not registered yet. Check the email address, or create a free reader account.",
    { email: "No account uses this email address." },
  );

const wrongPassword = () =>
  new AppError(
    401,
    "WRONG_PASSWORD",
    "The password is incorrect. Try again, or reset it with Forgot your password.",
    { password: "This password is incorrect." },
  );

/** The admin portal gets a stricter limit on top of the general login limits. */
const adminPortalLimit: RequestHandler = (req, res, next) => {
  if (req.body?.portal !== "admin") return next();
  const [byIp, byEmail] = rateLimits.adminLogin;
  byIp(req, res, (err) => (err ? next(err) : byEmail(req, res, next)));
};

// FR-02: the reader and publisher portals say whether the email is not registered or the
// password is wrong (registration already reveals whether an email is taken, so this hides
// nothing more). A reader or publisher who uses the other portal is told where to go, but only
// after the password is verified. The admin portal never says more than "incorrect", and the
// public portals treat the admin's email as not registered, so it is never revealed.
authRouter.post(
  "/login",
  ...rateLimits.login,
  adminPortalLimit,
  validateBody(loginSchema),
  async (req, res) => {
    const { email, password, portal } = req.body as z.infer<typeof loginSchema>;
    const found = await prisma.user.findUnique({ where: { email } });
    // On a public portal the admin account does not exist.
    const user = portal !== "admin" && found?.role === "ADMIN" ? null : found;
    const ok = user
      ? await checkPassword(password, user.passwordHash)
      : await checkDummyPassword(password);
    if (portal === "admin" && (!user || !ok)) throw invalidCredentials();
    if (!user) throw notRegistered(portal);
    if (!ok) throw wrongPassword();

    if (user.role !== portalRole[portal]) {
      if (portal === "admin") throw invalidCredentials();
      const publisher = user.role === "PUBLISHER";
      throw new AppError(
        403,
        "WRONG_PORTAL",
        publisher
          ? "This is a publisher account, please use Publisher login."
          : "This is a reader account, please use Reader login.",
        { portal: publisher ? "publisher" : "reader" },
      );
    }

    startSession(res, user.id);
    const row = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: authUserSelect,
    });
    res.json({ user: toAuthUser(row) });
  },
);

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(SESSION_COOKIE, clearSessionCookieOptions);
  res.status(204).end();
});

// Returns { user: null } when logged out, so the header can render without an error.
authRouter.get("/me", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ user: req.user });
});

authRouter.post("/verify-email", validateBody(tokenSchema), async (req, res) => {
  const { token } = req.body as z.infer<typeof tokenSchema>;
  const userId = await consumeEmailToken(token, "VERIFY_EMAIL");
  if (!userId) {
    throw new AppError(
      400,
      "INVALID_TOKEN",
      "This link is invalid, has expired or has already been used. Log in and ask for a new one.",
    );
  }
  const row = await prisma.user.update({
    where: { id: userId },
    data: { emailVerifiedAt: new Date() },
    select: authUserSelect,
  });
  res.json({ user: toAuthUser(row) });
});

authRouter.post(
  "/resend-verification",
  rateLimits.resendVerification,
  requireAuth,
  async (req, res) => {
    const user = req.user!;
    if (user.emailVerified) {
      res.json({ message: "Your email address is already confirmed." });
      return;
    }
    if (!(await sendVerification(user))) {
      throw new AppError(
        502,
        "EMAIL_FAILED",
        "We could not send the email. Please try again in a few minutes.",
      );
    }
    res.json({ message: `We have sent a new link to ${user.email}.` });
  },
);

const FORGOT_MESSAGE =
  "If an account exists for that email, we have sent a link to reset the password. It is valid for 1 hour.";

// FR-04: always the same response, whether or not the email exists.
authRouter.post(
  "/forgot-password",
  ...rateLimits.forgotPassword,
  validateBody(forgotPasswordSchema),
  async (req, res) => {
    const { email } = req.body as z.infer<typeof forgotPasswordSchema>;
    const user = await prisma.user.findUnique({ where: { email } });
    // The admin password lives in backend/.env (a reset would be undone on the next start), so
    // no reset link is sent for it. The response stays the same, so nothing is revealed.
    if (user && user.role !== "ADMIN") {
      const token = await createEmailToken(user.id, "RESET_PASSWORD", RESET_TOKEN_HOURS);
      if (
        !(await sendResetPassword(
          { email: user.email, name: user.name },
          token,
          accountPortal(user.role),
        ))
      ) {
        throw new AppError(
          502,
          "EMAIL_FAILED",
          "We could not send the email. Please try again in a few minutes.",
        );
      }
    }
    res.json({ message: FORGOT_MESSAGE });
  },
);

authRouter.post("/reset-password", validateBody(resetPasswordSchema), async (req, res) => {
  const { token, password } = req.body as z.infer<typeof resetPasswordSchema>;
  const userId = await consumeEmailToken(token, "RESET_PASSWORD");
  if (!userId) {
    throw new AppError(
      400,
      "INVALID_TOKEN",
      "This link is invalid, has expired or has already been used. Ask for a new one.",
    );
  }
  const owner = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (owner.role === "ADMIN") throw adminPasswordManaged();
  const passwordHash = await hashPassword(password);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    // A reset invalidates every other outstanding reset link (TRD 7.2).
    prisma.emailToken.updateMany({
      where: { userId, type: "RESET_PASSWORD", usedAt: null },
      data: { usedAt: new Date() },
    }),
  ]);
  res.json({ message: "Your password has been changed. You can now log in." });
});
