// The rich text set from PRD 6.2 / TRD 8.1, as Tiptap extensions. The editor (browser) and the
// validator (server) build their schema from this list, so they always agree.
//
// This file exists twice, byte for byte: backend/src/shared/richtext-extensions.ts and
// frontend/src/lib/richtext-extensions.ts. A backend test fails if the two copies differ.
import { Node, type Extensions } from "@tiptap/core";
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
];
