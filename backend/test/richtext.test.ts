import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AppError } from "../src/middleware/error.js";
import { renderBody } from "../src/services/richtext.service.js";
import { imagePrefix, validBody } from "./helpers.js";

const doc = (...content: unknown[]) => ({ type: "doc", content });
const para = (...content: unknown[]) => ({ type: "paragraph", content });
const text = (t: string, marks?: unknown[]) => ({ type: "text", text: t, ...(marks && { marks }) });

/** Runs renderBody and returns the field message of the 400 it throws. */
function rejection(json: unknown): string {
  try {
    renderBody(json);
  } catch (err) {
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).status).toBe(400);
    return (err as AppError).fields?.bodyJson ?? "";
  }
  throw new Error("Expected the body to be rejected");
}

describe("rich text: accepted content", () => {
  it("renders the allowed set to sanitised HTML, plain text and a word count", () => {
    const out = renderBody(validBody());
    expect(out.bodyHtml).toContain("<h2>Opening day</h2>");
    expect(out.bodyHtml).toContain("<strong>Big news. </strong>");
    expect(out.bodyHtml).toContain(
      '<a href="https://example.co.nz" rel="noopener noreferrer nofollow" target="_blank">',
    );
    expect(out.bodyHtml).toContain("<ul><li><p>Jobs</p></li></ul>");
    // Images are delivered through the "hero" transformation, with alt text and caption.
    expect(out.bodyHtml).toContain(
      `<figure><img src="${imagePrefix()}c_limit,w_1600,f_auto,q_auto/v1/factory.jpg" alt="The factory" /><figcaption>Opening</figcaption></figure>`,
    );
    expect(out.bodyHtml).toContain("<hr />");
    expect(out.bodyText).toContain("Opening day\nBig news.");
    expect(out.wordCount).toBeGreaterThanOrEqual(60);
  });

  it("accepts headings 2 and 3, italic, ordered lists, block quotes and mailto links", () => {
    const out = renderBody(
      doc(
        { type: "heading", attrs: { level: 3 }, content: [text("Sub")] },
        { type: "blockquote", content: [para(text("Quoted", [{ type: "italic" }]))] },
        {
          type: "orderedList",
          attrs: { start: 3 },
          content: [{ type: "listItem", content: [para(text("One"))] }],
        },
        para(text("Email us", [{ type: "link", attrs: { href: "mailto:media@example.com" } }])),
      ),
    );
    expect(out.bodyHtml).toContain("<h3>Sub</h3>");
    expect(out.bodyHtml).toContain("<blockquote><p><em>Quoted</em></p></blockquote>");
    expect(out.bodyHtml).toContain('<ol start="3"><li><p>One</p></li></ol>');
    expect(out.bodyHtml).toContain('<a href="mailto:media@example.com">Email us</a>');
  });

  it("escapes HTML typed as text instead of running it", () => {
    const out = renderBody(
      doc(para(text('<script>alert("x")</script><img src=x onerror=alert(1)>'))),
    );
    expect(out.bodyHtml).not.toContain("<script");
    expect(out.bodyHtml).not.toContain("<img");
    expect(out.bodyHtml).toContain("&lt;script&gt;");
  });
});

describe("rich text: rejected content", () => {
  it("rejects script tags sent as nodes", () => {
    expect(rejection(doc({ type: "script", content: [text("alert(1)")] }))).toMatch(/not allowed/);
  });

  it("rejects unknown nodes and marks (tables, code, colours)", () => {
    expect(rejection(doc({ type: "table", content: [] }))).toMatch(/"table" is not allowed/);
    expect(rejection(doc({ type: "codeBlock", content: [text("x")] }))).toMatch(/not allowed/);
    expect(
      rejection(doc(para(text("x", [{ type: "textStyle", attrs: { color: "red" } }])))),
    ).toMatch(/"textStyle" is not allowed/);
    expect(rejection(doc(para(text("x", [{ type: "strike" }]))))).toMatch(/not allowed/);
  });

  it("rejects javascript:, data: and other non-web links", () => {
    for (const href of [
      "javascript:alert(1)",
      " JavaScript:alert(1)",
      "data:text/html,x",
      "ftp://x.nz",
      "/relative",
    ]) {
      expect(rejection(doc(para(text("x", [{ type: "link", attrs: { href } }]))))).toMatch(
        /Links must/,
      );
    }
  });

  it("rejects images from other domains and images without alt text", () => {
    const image = (attrs: Record<string, unknown>) => doc({ type: "image", attrs });
    for (const src of [
      "https://evil.example.com/x.jpg",
      "https://res.cloudinary.com/someone-else/image/upload/x.jpg",
      `http://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/x.jpg`,
      "javascript:alert(1)",
    ]) {
      expect(rejection(image({ src, alt: "x" }))).toMatch(/uploaded through/);
    }
    expect(rejection(image({ src: `${imagePrefix()}x.jpg`, alt: "  " }))).toMatch(/alt text/);
    expect(rejection(image({ src: `${imagePrefix()}x.jpg` }))).toMatch(/alt text/);
  });

  it("rejects unknown attributes, extra keys and heading level 1", () => {
    expect(
      rejection(doc({ type: "paragraph", attrs: { onclick: "x" }, content: [text("x")] })),
    ).toMatch(/unsupported setting/);
    expect(rejection(doc({ ...para(text("x")), html: "<b>x</b>" }))).toMatch(/unsupported data/);
    expect(rejection(doc({ type: "heading", attrs: { level: 1 }, content: [text("x")] }))).toMatch(
      /level 2 or 3/,
    );
  });

  it("rejects content that breaks the schema, deep nesting and non-documents", () => {
    expect(rejection(doc(text("text directly in the document")))).toMatch(/not allowed/);
    expect(rejection({ type: "paragraph", content: [] })).toMatch(/not valid/);
    expect(rejection("<p>html string</p>")).toMatch(/not valid/);
    let deep: unknown = para(text("x"));
    for (let i = 0; i < 20; i++) deep = { type: "blockquote", content: [deep] };
    expect(rejection(doc(deep))).toMatch(/nested too deeply/);
  });
});

describe("shared extension list", () => {
  it("is identical in the backend and the frontend (TRD 8.2)", () => {
    const backend = readFileSync("src/shared/richtext-extensions.ts", "utf8");
    const frontend = readFileSync("../frontend/src/lib/richtext-extensions.ts", "utf8");
    expect(frontend).toBe(backend);
  });
});
