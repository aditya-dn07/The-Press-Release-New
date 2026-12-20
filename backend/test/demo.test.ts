import { describe, expect, it } from "vitest";
import { demoReleases } from "../seed-data/demo-releases.js";
import { markdownToDoc } from "../seed-data/markdown.js";
import { taxonomySlugs } from "./taxonomy-slugs.js";
import { renderBody } from "../src/services/richtext.service.js";

// PRD 8 item 6: at least 12 demo releases, each valid for the normal save path.
describe("demo releases", () => {
  it("has at least 12, with unique slugs, known industries and regions", () => {
    expect(demoReleases.length).toBeGreaterThanOrEqual(12);
    expect(new Set(demoReleases.map((d) => d.slug)).size).toBe(demoReleases.length);
    for (const d of demoReleases) {
      expect(taxonomySlugs.industries, d.slug).toContain(d.industry);
      expect(taxonomySlugs.regions, d.slug).toContain(d.region);
      expect(d.title.length, d.slug).toBeLessThanOrEqual(120);
      expect(d.summary.length, d.slug).toBeGreaterThanOrEqual(30);
      expect(d.summary.length, d.slug).toBeLessThanOrEqual(300);
      expect(d.body, d.slug).toMatch(/fictional/i);
    }
  });

  it("converts every body into a valid document of 50 to 1,500 words", () => {
    for (const d of demoReleases) {
      const body = renderBody(markdownToDoc(d.body));
      expect(body.wordCount, d.slug).toBeGreaterThanOrEqual(50);
      expect(body.wordCount, d.slug).toBeLessThanOrEqual(1500);
      expect(body.bodyHtml, d.slug).toContain("<h2>");
    }
  });

  it("converts headings, lists, quotes and paragraphs", () => {
    expect(markdownToDoc("## Head\n\n- one\n- two\n\n> said\n\nPlain\ntext")).toEqual({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Head" }] },
        {
          type: "bulletList",
          content: ["one", "two"].map((t) => ({
            type: "listItem",
            content: [{ type: "paragraph", content: [{ type: "text", text: t }] }],
          })),
        },
        {
          type: "blockquote",
          content: [{ type: "paragraph", content: [{ type: "text", text: "said" }] }],
        },
        { type: "paragraph", content: [{ type: "text", text: "Plain text" }] },
      ],
    });
  });
});
