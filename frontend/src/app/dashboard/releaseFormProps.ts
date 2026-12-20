import { apiGet } from "@/lib/api";
import { serverGet } from "@/lib/auth";
import type { Organisation, Taxonomy, User } from "@/lib/types";

/** Data both the new and edit pages give the release form. */
export async function releaseFormProps(user: User) {
  const [taxonomy, { organisation }] = await Promise.all([
    apiGet<Taxonomy>("/public/taxonomy", { revalidate: 300 }),
    serverGet<{ organisation: Organisation }>("/organisation"),
  ]);

  let cannotSubmitReason: string | null = null;
  if (!user.emailVerified)
    cannotSubmitReason =
      "Confirm your email address first, using the link we sent you. You can save drafts in the meantime.";
  else if (organisation.status === "PENDING")
    cannotSubmitReason = `Our team is verifying ${organisation.name}. You can save this release as a draft and submit it once your organisation is verified.`;
  else if (organisation.status === "SUSPENDED")
    cannotSubmitReason =
      "Your organisation is suspended, so releases cannot be submitted. Please contact us.";

  return {
    taxonomy,
    defaults: {
      boilerplate: organisation.boilerplate ?? "",
      contactName: organisation.contactName ?? user.name,
      contactEmail: organisation.contactEmail ?? user.email,
      contactPhone: organisation.contactPhone ?? "",
    },
    canSubmit: cannotSubmitReason === null,
    cannotSubmitReason,
  };
}
