import { z } from "zod";

export const REVIEW_REASON_MIN = 20; // PRD FR-41
export const REVIEW_REASON_MAX = 2000;

const reason = z
  .string({ error: "Write a reason for the publisher" })
  .trim()
  .min(REVIEW_REASON_MIN, `The reason must be at least ${REVIEW_REASON_MIN} characters`)
  .max(REVIEW_REASON_MAX, `The reason must be at most ${REVIEW_REASON_MAX} characters`);

export const reasonSchema = z.object({ reason });
export const featureSchema = z.object({
  featured: z.boolean({ error: "featured must be true or false" }),
});

export const adminReleaseQuery = z.object({
  status: z.enum(["DRAFT", "PENDING", "PUBLISHED", "REJECTED", "WITHDRAWN"]).default("PENDING"),
});
export const adminOrganisationQuery = z.object({
  status: z.enum(["PENDING", "VERIFIED", "SUSPENDED"]).optional(),
});
