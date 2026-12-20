// Converts the demo releases' simple Markdown-like bodies into Tiptap JSON (TRD 13).
import type { JSONContent } from "@tiptap/core";

const text = (t: string): JSONContent[] => [{ type: "text", text: t }];

/** "## " heading, "- " list items, "> " quote, otherwise a paragraph. Blocks are separated by blank lines. */
export function markdownToDoc(markdown: string): JSONContent {
  const content: JSONContent[] = [];
  for (const block of markdown.trim().split(/\n\s*\n/)) {
    const lines = block.split("\n").map((l) => l.trim());
    if (lines[0].startsWith("## ")) {
      content.push({ type: "heading", attrs: { level: 2 }, content: text(lines[0].slice(3)) });
    } else if (lines.every((l) => l.startsWith("- "))) {
      content.push({
        type: "bulletList",
        content: lines.map((l) => ({
          type: "listItem",
          content: [{ type: "paragraph", content: text(l.slice(2)) }],
        })),
      });
    } else if (lines[0].startsWith("> ")) {
      content.push({
        type: "blockquote",
        content: [
          { type: "paragraph", content: text(lines.map((l) => l.replace(/^> /, "")).join(" ")) },
        ],
      });
    } else {
      content.push({ type: "paragraph", content: text(lines.join(" ")) });
    }
  }
  return { type: "doc", content };
}
