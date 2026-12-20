/**
 * Shows a release body. The HTML was generated and sanitised by the backend from the stored
 * Tiptap JSON (TRD 8.2); no other HTML is ever inserted into the page.
 */
export function RichTextView({ html, className = "" }: { html: string; className?: string }) {
  return <div className={`prose ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
