"use server";

import { revalidatePath } from "next/cache";

/**
 * Called after an admin approves, features or unpublishes a release, so public pages show the
 * change at once instead of after their 60 s / 300 s cache (TRD 4.2). It only makes Next.js
 * fetch fresh data, so it is harmless if called by anyone.
 */
export async function refreshPublicPages(slug: string) {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return;
  revalidatePath("/");
  revalidatePath("/releases");
  revalidatePath(`/releases/${slug}`);
  revalidatePath("/sitemap.xml");
}
