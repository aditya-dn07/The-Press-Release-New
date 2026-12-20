import { Router } from "express";
import type { z } from "zod";
import { AppError } from "../middleware/error.js";
import { rateLimits } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import { sendContactMessage } from "../services/email.service.js";
import { contactSchema } from "../validators/public.js";

// FR-15 and FR-46: contact messages are emailed to the site owner, never stored.
export const contactRouter = Router();

const SENT = "Thank you. Your message has been sent, and we will reply by email.";

contactRouter.post("/", rateLimits.contact, validateBody(contactSchema), async (req, res) => {
  const { website, ...message } = req.body as z.infer<typeof contactSchema>;
  // A filled honeypot means a bot: answer as if it worked, send nothing.
  if (website?.trim()) {
    res.json({ message: SENT });
    return;
  }
  if (!(await sendContactMessage(message))) {
    // Unlike other emails, the message itself is the whole action, so say it failed.
    throw new AppError(
      502,
      "EMAIL_FAILED",
      "Your message could not be sent just now. Please try again in a few minutes.",
    );
  }
  res.json({ message: SENT });
});
