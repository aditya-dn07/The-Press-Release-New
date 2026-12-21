/**
 * Puts each table in a focusable, horizontally scrollable region so wide tables never widen the
 * page (readable at 360 px). The HTML is the backend's sanitised output, where a table is always
 * a bare "<table>" optionally followed by "<caption>text</caption>".
 */
export function wrapTables(html: string) {
  return html
    .replace(/<table>(?:<caption>([\s\S]*?)<\/caption>)?/g, (match, caption?: string) => {
      const name = caption
        ? `Table: ${caption.replace(/<[^>]*>/g, "").replace(/"/g, "&quot;")}`
        : "Table";
      return `<div class="table-scroll" role="region" tabindex="0" aria-label="${name}">${match}`;
    })
    .replace(/<\/table>/g, "</table></div>");
}

/**
 * Shows a release body. The HTML was generated and sanitised by the backend from the stored
 * Tiptap JSON (TRD 8.2); no other HTML is ever inserted into the page.
 */
export function RichTextView({ html, className = "" }: { html: string; className?: string }) {
  return (
    <div className={`prose ${className}`} dangerouslySetInnerHTML={{ __html: wrapTables(html) }} />
  );
}
