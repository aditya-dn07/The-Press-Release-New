"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/Button";
import { ApiError } from "@/lib/api";
import { IMAGE_MAX_MB, IMAGE_TYPES, imageVariant, uploadImage } from "@/lib/images";
import type { UploadedImage } from "@/lib/types";

export type ImageValue = { url: string; publicId: string | null } | null;

/**
 * Single image upload with a preview (cover image, organisation logo). The image goes to the
 * backend straight away; the parent saves the returned URL with the rest of the form.
 */
export function ImageUpload({
  id,
  describedBy,
  value,
  onChange,
  previewAlt,
  chooseLabel = "Choose image",
}: {
  id: string;
  describedBy?: string;
  value: ImageValue;
  onChange: (value: ImageValue, uploaded?: UploadedImage) => void;
  previewAlt: string;
  chooseLabel?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errorId = `${id}-upload-error`;

  async function onFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadImage(file);
      onChange({ url: uploaded.url, publicId: uploaded.publicId }, uploaded);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "The image could not be uploaded.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-3">
      {value && (
        // eslint-disable-next-line @next/next/no-img-element -- Cloudinary resizes on delivery
        <img
          src={imageVariant(value.url, "card")}
          alt={previewAlt}
          className="max-h-56 w-auto rounded-card border border-line"
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={IMAGE_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1} // the button below is the keyboard control
          aria-describedby={
            [describedBy, error ? errorId : null].filter(Boolean).join(" ") || undefined
          }
          onChange={(e) => void onFile(e.target.files?.[0])}
          disabled={uploading}
        />
        <Button
          variant="secondary"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          aria-busy={uploading}
        >
          {uploading ? "Uploading…" : value ? "Replace image" : chooseLabel}
        </Button>
        {value && !uploading && (
          <Button variant="secondary" onClick={() => onChange(null)}>
            Remove image
          </Button>
        )}
        <span className="text-sm text-muted">JPG, PNG or WebP, up to {IMAGE_MAX_MB} MB</span>
      </div>
      {uploading && (
        <p role="status" className="sr-only">
          Uploading image
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
