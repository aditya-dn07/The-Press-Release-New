// The rich text set from PRD 6.2 / TRD 8.1, as Tiptap extensions. The editor (browser) and the
// validator (server) build their schema from this list, so they always agree.
//
// This file exists twice, byte for byte: backend/src/shared/richtext-extensions.ts and
// frontend/src/lib/richtext-extensions.ts. A backend test fails if the two copies differ.
import { Node, type Extensions, type JSONContent } from "@tiptap/core";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import StarterKit from "@tiptap/starter-kit";

/** Link targets allowed in release bodies. */
export const isAllowedLink = (href: string) => /^(https?:\/\/|mailto:)/i.test(href.trim());

/**
 * Block image with alt text and an optional caption, rendered as <figure>. Only images inserted
 * through the platform carry `data-release-image`, so pasted images from elsewhere are dropped.
 */
export const ReleaseImage = Node.create({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: "" },
      caption: { default: null },
    };
  },

  parseHTML() {
    return [
      {
        tag: "figure[data-release-image]",
        getAttrs: (el) => {
          const img = el.querySelector("img");
          if (!img) return false;
          return {
            src: img.getAttribute("src"),
            alt: img.getAttribute("alt") ?? "",
            caption: el.querySelector("figcaption")?.textContent || null,
          };
        },
      },
    ];
  },

  renderHTML({ node }) {
    const img = ["img", { src: node.attrs.src, alt: node.attrs.alt }];
    return node.attrs.caption
      ? ["figure", { "data-release-image": "" }, img, ["figcaption", {}, node.attrs.caption]]
      : ["figure", { "data-release-image": "" }, img];
  },
});

/** Table limits (PRD 6.2): no merged cells, one paragraph of text per cell. */
export const tableLimits = { columns: 8, rows: 40, caption: 200 };

/**
 * A table with an optional caption (its accessible name). Rendered as plain
 * <table><caption><tbody><tr><th|td> with no style, class or width attributes.
 */
export const ReleaseTable = Table.extend({
  addAttributes() {
    return {
      caption: {
        default: null,
        parseHTML: (el) => el.querySelector("caption")?.textContent?.trim() || null,
        rendered: false,
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: "table",
        // The caption is an attribute, not content.
        contentElement: (el) => {
          const copy = el.cloneNode(true) as HTMLElement;
          copy.querySelector("caption")?.remove();
          return copy;
        },
      },
    ];
  },
  renderHTML({ node }) {
    return node.attrs.caption
      ? ["table", {}, ["caption", {}, node.attrs.caption], ["tbody", 0]]
      : ["table", {}, ["tbody", 0]];
  },
  addKeyboardShortcuts() {
    // Tab moves between cells; from the last cell it leaves the editor (no new rows, no trap).
    return {
      Tab: () => this.editor.commands.goToNextCell(),
      "Shift-Tab": () => this.editor.commands.goToPreviousCell(),
    };
  },
}).configure({ resizable: false, allowTableNodeSelection: false });

// prosemirror-tables needs colspan, rowspan and colwidth; pasted merges and widths are dropped.
const cellAttributes = () => ({
  colspan: { default: 1, parseHTML: () => 1, rendered: false },
  rowspan: { default: 1, parseHTML: () => 1, rendered: false },
  colwidth: { default: null, parseHTML: () => null, rendered: false },
});

export const ReleaseTableCell = TableCell.extend({
  content: "paragraph",
  addAttributes: cellAttributes,
  renderHTML: () => ["td", {}, 0],
});

export const ReleaseTableHeader = TableHeader.extend({
  content: "paragraph",
  addAttributes: cellAttributes,
  renderHTML: () => ["th", { scope: "col" }, 0],
});

/** Table captions in document order; they count as body text (word count and search). */
export function tableCaptions(doc: JSONContent): string[] {
  const out: string[] = [];
  const walk = (node: JSONContent) => {
    if (node.type === "table" && typeof node.attrs?.caption === "string" && node.attrs.caption)
      out.push(node.attrs.caption);
    node.content?.forEach(walk);
  };
  walk(doc);
  return out;
}

export const richTextExtensions: Extensions = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    code: false,
    codeBlock: false,
    strike: false,
    underline: false,
    hardBreak: false,
    link: {
      openOnClick: false,
      autolink: true,
      defaultProtocol: "https",
      isAllowedUri: (url) => isAllowedLink(url),
      HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
    },
  }),
  ReleaseImage,
  ReleaseTable,
  TableRow,
  ReleaseTableHeader,
  ReleaseTableCell,
];
