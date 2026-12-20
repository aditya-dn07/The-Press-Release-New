// Image uploads (TRD 9): check the file, then send it to Cloudinary with a signed upload request.
// Plain fetch, no SDK. Transformations (card 800 px, hero 1600 px) are applied on delivery.
import { createHash } from "node:crypto";
import { imageSize } from "image-size";
import { env } from "../config/env.js";
import { limits } from "../config/limits.js";
import { AppError } from "../middleware/error.js";

export type UploadedImage = { url: string; publicId: string; width: number; height: number };
type ImageType = (typeof limits.image.types)[number];

/** Every image URL we accept must start with this (our Cloudinary account, upload type). */
export function cloudinaryImagePrefix(): string | null {
  return env.CLOUDINARY_CLOUD_NAME
    ? `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/image/upload/`
    : null;
}

export const isOwnImageUrl = (url: string) => {
  const prefix = cloudinaryImagePrefix();
  return Boolean(prefix && url.startsWith(prefix) && !/[\s"'<>]/.test(url));
};

const presets = {
  card: "c_limit,w_800,f_auto,q_auto",
  hero: "c_limit,w_1600,f_auto,q_auto",
} as const;

/** Adds a delivery transformation to one of our Cloudinary URLs; other strings pass unchanged. */
export function deliveryUrl(url: string, preset: keyof typeof presets): string {
  const prefix = cloudinaryImagePrefix();
  if (!prefix || !url.startsWith(prefix)) return url;
  return `${prefix}${presets[preset]}/${url.slice(prefix.length)}`;
}

/** Reads the file signature ("magic bytes"); the declared MIME type is not trusted on its own. */
export function detectImageType(buf: Buffer): ImageType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
    return "image/png";
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("latin1") === "RIFF" &&
    buf.subarray(8, 12).toString("latin1") === "WEBP"
  )
    return "image/webp";
  return null;
}

const fileError = (message: string, status = 400) =>
  new AppError(status, "VALIDATION_ERROR", "The image cannot be used", { file: message });

/** Checks type, signature and dimensions. Returns the detected type. */
export function checkImage(file: { buffer: Buffer; mimetype: string; size: number }): ImageType {
  if (file.size > limits.image.maxBytes)
    throw fileError(`The image must be ${limits.image.maxBytes / 1024 / 1024} MB or smaller.`, 413);
  const detected = detectImageType(file.buffer);
  if (!detected || detected !== file.mimetype.replace("image/jpg", "image/jpeg"))
    throw fileError("Upload a JPG, PNG or WebP image.");
  let size;
  try {
    size = imageSize(file.buffer);
  } catch {
    throw fileError("The image file looks damaged. Try saving it again and re-uploading.");
  }
  if (!size.width || !size.height) throw fileError("The image file looks damaged.");
  if (Math.max(size.width, size.height) > limits.image.maxDimension)
    throw fileError(
      `The image is too large: at most ${limits.image.maxDimension} pixels on its longest side.`,
    );
  return detected;
}

/** The network call, kept in an object so tests can replace it. */
export const imageStore = {
  async upload(file: Buffer, type: ImageType, folder: string): Promise<UploadedImage> {
    const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key } = env;
    const secret = env.CLOUDINARY_API_SECRET;
    if (!cloud || !key || !secret)
      throw new AppError(503, "UPLOADS_UNAVAILABLE", "Image uploads are not set up yet.");

    const timestamp = Math.floor(Date.now() / 1000).toString();
    // Cloudinary signature: the signed parameters sorted by name, then the API secret, SHA-1.
    const signature = createHash("sha1")
      .update(`folder=${folder}&timestamp=${timestamp}${secret}`)
      .digest("hex");

    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(file)], { type }));
    form.append("api_key", key);
    form.append("timestamp", timestamp);
    form.append("folder", folder);
    form.append("signature", signature);

    let res: Response;
    try {
      res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(30_000),
      });
    } catch (err) {
      console.error("Cloudinary upload failed (network or timeout)", err);
      throw new AppError(
        502,
        "UPLOAD_FAILED",
        "The image could not be uploaded. Please try again.",
      );
    }
    const body = (await res.json().catch(() => null)) as {
      secure_url?: string;
      public_id?: string;
      width?: number;
      height?: number;
      error?: { message?: string };
    } | null;
    if (!res.ok || !body?.secure_url || !body.public_id || !isOwnImageUrl(body.secure_url)) {
      console.error(
        `Cloudinary upload failed (${res.status}): ${body?.error?.message ?? "no body"}`,
      );
      throw new AppError(
        502,
        "UPLOAD_FAILED",
        "The image could not be uploaded. Please try again.",
      );
    }
    return {
      url: body.secure_url,
      publicId: body.public_id,
      width: body.width ?? 0,
      height: body.height ?? 0,
    };
  },
};

/** One folder per organisation, as TRD 9 asks. */
export const organisationFolder = (organisationId: string) =>
  `the-press-release/organisations/${organisationId}`;
