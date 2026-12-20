import { ApiError } from "@/lib/api";
import type { UploadedImage } from "@/lib/types";

// Mirrors backend limits (TRD 9); the backend checks again and has the final say.
export const IMAGE_MAX_MB = 5;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const presets = {
  thumb: "c_fill,w_160,h_120,f_auto,q_auto",
  card: "c_limit,w_800,f_auto,q_auto",
  hero: "c_limit,w_1600,f_auto,q_auto",
} as const;

/** Adds a Cloudinary delivery transformation (sizes are generated on delivery, TRD 9). */
export function imageVariant(url: string, preset: keyof typeof presets) {
  return url.replace(
    /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)/,
    `$1${presets[preset]}/`,
  );
}

/** Uploads one image through the backend. Throws ApiError with a message for the user. */
export async function uploadImage(file: File): Promise<UploadedImage> {
  if (!IMAGE_TYPES.includes(file.type))
    throw new ApiError(400, "VALIDATION_ERROR", "Upload a JPG, PNG or WebP image.");
  if (file.size > IMAGE_MAX_MB * 1024 * 1024)
    throw new ApiError(413, "VALIDATION_ERROR", `The image must be ${IMAGE_MAX_MB} MB or smaller.`);

  const body = new FormData();
  body.append("file", file);
  let res: Response;
  try {
    res = await fetch("/api/uploads/image", {
      method: "POST",
      body,
      credentials: "same-origin",
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "The upload did not finish. Please try again.");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      json?.error?.fields?.file ?? json?.error?.message ?? "The image could not be uploaded.";
    throw new ApiError(res.status, json?.error?.code ?? "HTTP_ERROR", message);
  }
  return json as UploadedImage;
}
