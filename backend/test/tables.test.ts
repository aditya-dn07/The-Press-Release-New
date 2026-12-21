import { getSchema } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { AppError } from "../src/middleware/error.js";
import { renderBody } from "../src/services/richtext.service.js";
import { richTextExtensions, tableLimits } from "../src/shared/richtext-extensions.js";

// Change 4: tables in the release body (PRD 6.2, TRD 8).

const doc = (...content: unknown[]) => ({ type: "doc", content });
const para = (...content: unknown[]) => ({ type: "paragraph", content });
const text = (t: string, marks?: unknown[]) => ({ type: "text", text: t, ...(marks && { marks }) });
const cell = (t: string, type = "tableCell", attrs?: Record<string, unknown>) => ({
  type,
  ...(attrs && { attrs }),
  content: [para(text(t))],
});
const row = (...cells: unknown[]) => ({ type: "tableRow", content: cells });
const table = (rows: unknown[], attrs?: Record<string, unknown>) => ({
  type: "table",
  ...(attrs && { attrs }),
  content: rows,
});
/** A rows x columns table with a header row. */
const grid = (rows: number, columns: number) =>
  table(
    Array.from({ length: rows }, (_, r) =>
      row(
        ...Array.from({ length: columns }, (_, c) =>
          cell(`r${r}c${c}`, r === 0 ? "tableHeader" : "tableCell"),
        ),
      ),
    ),
  );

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

describe("tables: accepted", () => {
  it("renders a header row, cells with bold, italic and links, and a caption", () => {
    const out = renderBody(
      doc(
        para(text("Our courses.")),
        table(
          [
            row(cell("Course", "tableHeader"), cell("Weeks", "tableHeader")),
            row(
              {
                type: "tableCell",
                content: [
                  para(
                    text("Solar", [{ type: "bold" }]),
                    text(" "),
                    text("info", [{ type: "link", attrs: { href: "https://example.co.nz" } }]),
                  ),
                ],
              },
              { type: "tableCell", content: [para(text("six", [{ type: "italic" }]))] },
            ),
          ],
          { caption: "Courses on offer" },
        ),
      ),
    );
    expect(out.bodyHtml).toContain(
      '<table><caption>Courses on offer</caption><tbody><tr><th scope="col"><p>Course</p></th><th scope="col"><p>Weeks</p></th></tr>',
    );
    expect(out.bodyHtml).toContain(
      '<td><p><strong>Solar</strong> <a href="https://example.co.nz" rel="noopener noreferrer nofollow" target="_blank">info</a></p></td><td><p><em>six</em></p></td></tr></tbody></table>',
    );
    // No style, class, width or span attributes anywhere.
    expect(out.bodyHtml).not.toMatch(/style=|class=|colspan|rowspan|colgroup|width/);
  });

  it("counts every cell and the caption as words and keeps cells apart in the text", () => {
    const out = renderBody(
      doc(
        para(text("Intro words here.")),
        table([row(cell("Alpha beta", "tableHeader"), cell("Gamma", "tableHeader"))], {
          caption: "Caption words",
        }),
      ),
    );
    expect(out.bodyText).toBe("Intro words here.\nAlpha beta\nGamma\nCaption words");
    expect(out.wordCount).toBe(8);
  });

  it("accepts the largest allowed table: 8 columns and 40 rows", () => {
    const out = renderBody(doc(grid(tableLimits.rows, tableLimits.columns)));
    expect(out.bodyHtml.match(/<tr>/g)).toHaveLength(40);
    expect(out.bodyHtml.match(/<th /g)).toHaveLength(8);
  });

  it("is part of the schema both apps build from the shared list", () => {
    const schema = getSchema(richTextExtensions);
    for (const name of ["table", "tableRow", "tableHeader", "tableCell"])
      expect(schema.nodes[name], name).toBeDefined();
    expect(schema.nodes.tableCell.spec.content).toBe("paragraph");
  });
});

describe("tables: rejected", () => {
  it("refuses more than 8 columns or 40 rows", () => {
    expect(rejection(doc(grid(2, 9)))).toMatch(/at most 8 columns/);
    expect(rejection(doc(grid(41, 2)))).toMatch(/at most 40 rows/);
  });

  it("refuses merged cells, set widths and rows of different lengths", () => {
    expect(
      rejection(
        doc(table([row(cell("a", "tableCell", { colspan: 2 })), row(cell("b"), cell("c"))])),
      ),
    ).toMatch(/merged cells/);
    expect(
      rejection(doc(table([row(cell("a", "tableCell", { rowspan: 2 })), row(cell("b"))]))),
    ).toMatch(/merged cells/);
    expect(rejection(doc(table([row(cell("a", "tableCell", { colwidth: [200] }))])))).toMatch(
      /column widths/,
    );
    expect(rejection(doc(table([row(cell("a"), cell("b")), row(cell("c"))])))).toMatch(
      /same number of cells/,
    );
  });

  it("refuses unknown attributes, a long caption and block content in cells", () => {
    expect(rejection(doc(table([row(cell("a"))], { style: "color:red" })))).toMatch(
      /unsupported setting/,
    );
    expect(rejection(doc(table([row(cell("a", "tableCell", { align: "left" }))])))).toMatch(
      /unsupported setting/,
    );
    expect(rejection(doc(table([row(cell("a"))], { caption: "x".repeat(201) })))).toMatch(
      /caption/,
    );
    expect(
      rejection(
        doc(
          table([
            row({
              type: "tableCell",
              content: [{ type: "heading", attrs: { level: 2 }, content: [text("No")] }],
            }),
          ]),
        ),
      ),
    ).toMatch(/not allowed/);
    expect(
      rejection(
        doc(table([row({ type: "tableCell", content: [para(text("a")), para(text("b"))] })])),
      ),
    ).toMatch(/not allowed/);
  });

  it("refuses tables inside lists and quotes, and empty tables or rows", () => {
    expect(rejection(doc({ type: "blockquote", content: [grid(2, 2)] }))).toMatch(/main text/);
    expect(
      rejection(
        doc({
          type: "bulletList",
          content: [{ type: "listItem", content: [para(text("x")), grid(2, 2)] }],
        }),
      ),
    ).toMatch(/main text/);
    expect(rejection(doc(table([])))).toMatch(/not allowed|at least one/);
    expect(rejection(doc(table([row()])))).toMatch(/at least one/);
  });

  it("escapes markup typed into cells and captions", () => {
    const out = renderBody(
      doc(table([row(cell("<script>alert(1)</script>"))], { caption: '<img src=x onerror="y">' })),
    );
    expect(out.bodyHtml).not.toContain("<script");
    expect(out.bodyHtml).not.toContain("<img");
    expect(out.bodyHtml).toContain("&lt;script&gt;");
  });
});
