// Release body validation and rendering (TRD 8.2). The client sends Tiptap JSON only; HTML, plain
// text and word count are always derived here.
import { getSchema, type JSONContent } from "@tiptap/core";
import { generateHTML } from "@tiptap/html";
import sanitizeHtml from "sanitize-html";
import { limits } from "../config/limits.js";
import { AppError } from "../middleware/error.js";
import { isAllowedLink, richTextExtensions } from "../shared/richtext-extensions.js";
import { cloudinaryImagePrefix, deliveryUrl } from "./image.service.js";

const schema = getSchema(richTextExtensions);

export const EMPTY_DOC: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };

export type RenderedBody = {
  bodyJson: JSONContent;
  bodyHtml: string;
  bodyText: string;
  wordCount: number;
};

const NODE_KEYS = new Set(["type", "attrs", "content", "marks", "text"]);
const MARK_KEYS = new Set(["type", "attrs"]);

function reject(message: string): never {
  throw new AppError(400, "VALIDATION_ERROR", "Some fields are invalid", { bodyJson: message });
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const optionalString = (v: unknown, max: number) =>
  v === null || v === undefined || (typeof v === "string" && v.length <= max);

/** Checks values of the attributes the schema knows; unknown attributes are rejected earlier. */
function checkNodeAttrs(type: string, attrs: Record<string, unknown>) {
  switch (type) {
    case "heading":
      if (attrs.level !== 2 && attrs.level !== 3) reject("Headings can only be level 2 or 3.");
      break;
    case "orderedList":
      if (attrs.start !== undefined && !(Number.isInteger(attrs.start) && Number(attrs.start) >= 1))
        reject("A numbered list has an invalid start number.");
      if (!optionalString(attrs.type, 10)) reject("A numbered list has an invalid type.");
      break;
    case "image": {
      const src = attrs.src;
      const prefix = cloudinaryImagePrefix();
      if (typeof src !== "string" || !prefix || !src.startsWith(prefix) || /[\s"'<>]/.test(src))
        reject("Images must be uploaded through The Press Release.");
      if (typeof attrs.alt !== "string" || !attrs.alt.trim())
        reject("Every image needs alt text (a short description of the image).");
      if (attrs.alt.length > limits.image.alt.max)
        reject(`Image alt text must be at most ${limits.image.alt.max} characters.`);
      if (!optionalString(attrs.caption, limits.image.caption.max))
        reject(`Image captions must be at most ${limits.image.caption.max} characters.`);
      break;
    }
  }
}

function checkMarks(marks: unknown) {
  if (marks === undefined) return;
  if (!Array.isArray(marks)) reject("The body is not valid.");
  for (const mark of marks) {
    if (!isPlainObject(mark) || typeof mark.type !== "string") reject("The body is not valid.");
    const markType = schema.marks[mark.type];
    if (!markType) reject(`Formatting "${mark.type}" is not allowed.`);
    for (const key of Object.keys(mark))
      if (!MARK_KEYS.has(key)) reject("The body contains unsupported data.");
    const attrs = mark.attrs ?? {};
    if (!isPlainObject(attrs)) reject("The body is not valid.");
    const known = markType.spec.attrs ?? {};
    for (const key of Object.keys(attrs))
      if (!(key in known)) reject(`Formatting "${mark.type}" has an unsupported setting.`);
    if (mark.type === "link") {
      const href = attrs.href;
      if (typeof href !== "string" || !isAllowedLink(href) || href.length > 2000)
        reject("Links must start with http://, https:// or mailto:.");
      try {
        const url = new URL(href.trim());
        if (!["http:", "https:", "mailto:"].includes(url.protocol)) throw new Error();
      } catch {
        reject(`"${href.slice(0, 60)}" is not a valid link.`);
      }
      if (!optionalString(attrs.title, 200)) reject("A link has an invalid title.");
    }
  }
}

/** Walks the raw JSON before ProseMirror sees it: types, keys, attributes, size and depth. */
function checkStructure(json: unknown) {
  let count = 0;
  const walk = (node: unknown, depth: number) => {
    if (++count > limits.richText.maxNodes) reject("The body is too long.");
    if (depth > limits.richText.maxDepth) reject("The body is nested too deeply.");
    if (!isPlainObject(node) || typeof node.type !== "string") reject("The body is not valid.");
    const nodeType = schema.nodes[node.type];
    if (!nodeType) reject(`Content of type "${node.type}" is not allowed.`);
    for (const key of Object.keys(node))
      if (!NODE_KEYS.has(key)) reject("The body contains unsupported data.");

    const attrs = node.attrs ?? {};
    if (!isPlainObject(attrs)) reject("The body is not valid.");
    const known = nodeType.spec.attrs ?? {};
    for (const key of Object.keys(attrs))
      if (!(key in known)) reject(`Content of type "${node.type}" has an unsupported setting.`);
    checkNodeAttrs(node.type, attrs);

    if (node.type === "text") {
      if (typeof node.text !== "string" || node.text.length > limits.richText.maxTextLength)
        reject("The body is not valid.");
    } else if (node.text !== undefined) reject("The body is not valid.");
    checkMarks(node.marks);

    if (node.content !== undefined) {
      if (!Array.isArray(node.content)) reject("The body is not valid.");
      for (const child of node.content) walk(child, depth + 1);
    }
  };
  walk(json, 0);
  if ((json as JSONContent).type !== "doc") reject("The body is not valid.");
}

// Second layer after rendering: only the tags and attributes the allowed set can produce.
const sanitizeOptions: sanitizeHtml.IOptions = {
  allowedTags: [
    "p",
    "h2",
    "h3",
    "strong",
    "em",
    "ul",
    "ol",
    "li",
    "blockquote",
    "a",
    "figure",
    "img",
    "figcaption",
    "hr",
  ],
  allowedAttributes: { a: ["href", "rel", "target"], img: ["src", "alt"], ol: ["start"] },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: ["https"] },
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  transformTags: {
    a: (tagName, attribs) => {
      const href = attribs.href ?? "";
      const external = /^https?:/i.test(href);
      const out: Record<string, string> = { href };
      if (external) Object.assign(out, { rel: "noopener noreferrer nofollow", target: "_blank" });
      return { tagName, attribs: out };
    },
    img: (tagName, attribs) => ({
      tagName,
      attribs: { src: deliveryUrl(attribs.src ?? "", "hero"), alt: attribs.alt ?? "" },
    }),
  },
};

export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** Validates a Tiptap document and derives HTML, text and word count. Throws a 400 on bad input. */
export function renderBody(json: unknown): RenderedBody {
  checkStructure(json);
  let doc;
  try {
    doc = schema.nodeFromJSON(json);
    doc.check();
  } catch {
    reject(
      "The body has content in a place it is not allowed (for example a heading inside a list).",
    );
  }
  const bodyJson = doc.toJSON() as JSONContent;
  const bodyHtml = sanitizeHtml(generateHTML(bodyJson, richTextExtensions), sanitizeOptions);
  const bodyText = doc.textBetween(0, doc.content.size, "\n", "").trim();
  return { bodyJson, bodyHtml, bodyText, wordCount: countWords(bodyText) };
}
