"use client";

import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Field, Input } from "@/components/Field";
import { ApiError } from "@/lib/api";
import { IMAGE_TYPES, imageVariant, uploadImage } from "@/lib/images";
import { releaseLimits } from "@/lib/limits";
import { isAllowedLink, richTextExtensions } from "@/lib/richtext-extensions";
import type { RichTextDoc, UploadedImage } from "@/lib/types";

export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

type Props = {
  id: string;
  labelId: string;
  describedBy?: string;
  invalid?: boolean;
  initialContent: RichTextDoc;
  onChange: (doc: RichTextDoc) => void;
};

/**
 * Tiptap editor limited to the allowed set (PRD 6.2). The schema comes from the shared
 * extension list, so anything else (pasted tables, colours, fonts) is dropped on paste.
 */
export function RichTextEditor({
  id,
  labelId,
  describedBy,
  invalid,
  initialContent,
  onChange,
}: Props) {
  const [panel, setPanel] = useState<"link" | "image" | null>(null);
  // Counted on creation as well as on every change, so a saved body shows its real count.
  const [words, setWords] = useState(0);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    extensions: richTextExtensions,
    content: initialContent as JSONContent,
    immediatelyRender: false, // rendered on the server first; the editor mounts in the browser
    onCreate: ({ editor }) => setWords(countWords(editor.getText({ blockSeparator: "\n" }))),
    onUpdate: ({ editor }) => {
      setWords(countWords(editor.getText({ blockSeparator: "\n" })));
      onChangeRef.current(editor.getJSON() as RichTextDoc);
    },
  });

  // Keep the accessible name, description and error state on the editable element current.
  useEffect(() => {
    editor?.setOptions({
      editorProps: {
        attributes: {
          id,
          role: "textbox",
          "aria-multiline": "true",
          "aria-labelledby": labelId,
          ...(describedBy && { "aria-describedby": describedBy }),
          ...(invalid && { "aria-invalid": "true" }),
          "data-field": "bodyJson",
          class: "prose min-h-72 max-w-none px-4 py-3",
        },
      },
    });
  }, [editor, id, labelId, describedBy, invalid]);

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            h2: e.isActive("heading", { level: 2 }),
            h3: e.isActive("heading", { level: 3 }),
            bulletList: e.isActive("bulletList"),
            orderedList: e.isActive("orderedList"),
            blockquote: e.isActive("blockquote"),
            link: e.isActive("link"),
            href: (e.getAttributes("link").href as string | undefined) ?? "",
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : null,
  });

  const { min, max } = releaseLimits.bodyWords;

  return (
    <div
      className={`rounded-md border bg-white ${invalid ? "border-danger" : "border-line"}`}
      data-testid="rich-text-editor"
    >
      <div
        role="toolbar"
        aria-label="Formatting"
        aria-controls={id}
        className="flex flex-wrap gap-1 border-b border-line bg-surface p-1.5"
      >
        <ToolButton
          label="Bold"
          pressed={state?.bold}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <strong>B</strong>
        </ToolButton>
        <ToolButton
          label="Italic"
          pressed={state?.italic}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <em className="font-serif">I</em>
        </ToolButton>
        <Divider />
        <ToolButton
          label="Heading"
          pressed={state?.h2}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          H2
        </ToolButton>
        <ToolButton
          label="Subheading"
          pressed={state?.h3}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
        >
          H3
        </ToolButton>
        <Divider />
        <ToolButton
          label="Bulleted list"
          pressed={state?.bulletList}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          • List
        </ToolButton>
        <ToolButton
          label="Numbered list"
          pressed={state?.orderedList}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          1. List
        </ToolButton>
        <ToolButton
          label="Quote"
          pressed={state?.blockquote}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        >
          Quote
        </ToolButton>
        <Divider />
        <ToolButton
          label="Link"
          pressed={panel === "link" || state?.link}
          expanded={panel === "link"}
          disabled={!editor}
          onClick={() => setPanel(panel === "link" ? null : "link")}
        >
          Link
        </ToolButton>
        <ToolButton
          label="Image"
          pressed={panel === "image"}
          expanded={panel === "image"}
          disabled={!editor}
          onClick={() => setPanel(panel === "image" ? null : "image")}
        >
          Image
        </ToolButton>
        <ToolButton
          label="Divider line"
          disabled={!editor}
          onClick={() => editor?.chain().focus().setHorizontalRule().run()}
        >
          Line
        </ToolButton>
        <Divider />
        <ToolButton
          label="Undo"
          disabled={!state?.canUndo}
          onClick={() => editor?.chain().focus().undo().run()}
        >
          Undo
        </ToolButton>
        <ToolButton
          label="Redo"
          disabled={!state?.canRedo}
          onClick={() => editor?.chain().focus().redo().run()}
        >
          Redo
        </ToolButton>
      </div>

      {editor && panel === "link" && (
        <LinkPanel editor={editor} currentHref={state?.href ?? ""} onClose={() => setPanel(null)} />
      )}
      {editor && panel === "image" && <ImagePanel editor={editor} onClose={() => setPanel(null)} />}

      {editor ? (
        <EditorContent editor={editor} />
      ) : (
        <div className="min-h-72 px-4 py-3 text-muted">Loading the editor…</div>
      )}

      <p className="border-t border-line px-4 py-2 text-sm text-muted" aria-live="polite">
        {words.toLocaleString("en-NZ")} {words === 1 ? "word" : "words"}
        <span className={words > max ? "font-semibold text-danger" : ""}>
          {" "}
          ({min} to {max.toLocaleString("en-NZ")} needed to submit)
        </span>
      </p>
    </div>
  );
}

function ToolButton({
  label,
  pressed,
  expanded,
  disabled,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  expanded?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed === undefined ? undefined : Boolean(pressed)}
      aria-expanded={expanded}
      disabled={disabled}
      // Keep the editor's selection when the button is clicked with the mouse.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`min-h-11 min-w-11 rounded px-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        pressed ? "bg-navy text-white" : "text-navy hover:bg-brand-tint"
      }`}
    >
      {children}
    </button>
  );
}

const Divider = () => <span aria-hidden="true" className="mx-0.5 my-2 w-px bg-line" />;

/** Accepts "example.co.nz" as well as full links; mailto: and http(s): only. */
function normaliseLink(raw: string) {
  const value = raw.trim();
  if (!value) return "";
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `mailto:${value}`;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return value;
  return `https://${value}`;
}

function LinkPanel({
  editor,
  currentHref,
  onClose,
}: {
  editor: Editor;
  currentHref: string;
  onClose: () => void;
}) {
  const [value, setValue] = useState(currentHref);
  const [error, setError] = useState<string | undefined>();

  function apply() {
    const href = normaliseLink(value);
    if (!href || !isAllowedLink(href)) {
      setError("Enter a web address (https://…) or an email address.");
      return;
    }
    const chain = editor.chain().focus();
    if (editor.state.selection.empty && !editor.isActive("link")) {
      chain
        .insertContent({
          type: "text",
          text: value.trim(),
          marks: [{ type: "link", attrs: { href } }],
        })
        .run();
    } else {
      chain.extendMarkRange("link").setLink({ href }).run();
    }
    onClose();
  }

  return (
    <div className="space-y-3 border-b border-line bg-brand-tint/50 p-4">
      <Field label="Link address" hint="A web address or an email address." error={error}>
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            value={value}
            autoFocus
            inputMode="url"
            placeholder="https://example.co.nz"
            aria-describedby={describedBy}
            invalid={invalid}
            onChange={(e) => {
              setValue(e.target.value);
              setError(undefined);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                apply();
              }
              if (e.key === "Escape") onClose();
            }}
          />
        )}
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={apply}>
          {currentHref ? "Update link" : "Add link"}
        </Button>
        {currentHref && (
          <Button
            variant="secondary"
            onClick={() => {
              editor.chain().focus().extendMarkRange("link").unsetLink().run();
              onClose();
            }}
          >
            Remove link
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function ImagePanel({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const fileId = useId();
  const [image, setImage] = useState<UploadedImage | null>(null);
  const [uploading, setUploading] = useState(false);
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [errors, setErrors] = useState<{ file?: string; alt?: string }>({});

  async function onFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setErrors({});
    try {
      setImage(await uploadImage(file));
    } catch (err) {
      setErrors({
        file: err instanceof ApiError ? err.message : "The image could not be uploaded.",
      });
    } finally {
      setUploading(false);
    }
  }

  function insert() {
    if (!image) {
      setErrors({ file: "Choose an image first." });
      return;
    }
    if (!alt.trim()) {
      setErrors({ alt: "Describe the image for people who cannot see it." });
      return;
    }
    editor
      .chain()
      .focus()
      .insertContent({
        type: "image",
        attrs: { src: image.url, alt: alt.trim(), caption: caption.trim() || null },
      })
      .run();
    onClose();
  }

  return (
    <div
      className="space-y-4 border-b border-line bg-brand-tint/50 p-4"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <Field
        id={fileId}
        label="Image"
        required
        hint="JPG, PNG or WebP, up to 5 MB."
        error={errors.file}
      >
        {({ id, describedBy }) => (
          <input
            id={id}
            type="file"
            accept={IMAGE_TYPES.join(",")}
            aria-describedby={describedBy}
            disabled={uploading}
            onChange={(e) => void onFile(e.target.files?.[0])}
            className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-md file:border file:border-brand file:bg-white file:px-4 file:font-semibold file:text-brand"
          />
        )}
      </Field>
      {uploading && (
        <p role="status" className="text-sm text-muted">
          Uploading…
        </p>
      )}
      {image && (
        // eslint-disable-next-line @next/next/no-img-element -- Cloudinary resizes on delivery
        <img
          src={imageVariant(image.url, "card")}
          alt=""
          className="max-h-48 rounded border border-line"
        />
      )}
      <Field
        label="Alt text"
        required
        hint="A short description of the image for screen readers, e.g. “Staff cutting the ribbon at the new factory”."
        error={errors.alt}
      >
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            value={alt}
            maxLength={releaseLimits.imageAlt}
            aria-describedby={describedBy}
            invalid={invalid}
            onChange={(e) => {
              setAlt(e.target.value);
              setErrors((x) => ({ ...x, alt: undefined }));
            }}
          />
        )}
      </Field>
      <Field label="Caption" hint="Optional. Shown under the image.">
        {({ id, describedBy }) => (
          <Input
            id={id}
            value={caption}
            maxLength={releaseLimits.imageCaption}
            aria-describedby={describedBy}
            onChange={(e) => setCaption(e.target.value)}
          />
        )}
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={insert} disabled={uploading}>
          Insert image
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
