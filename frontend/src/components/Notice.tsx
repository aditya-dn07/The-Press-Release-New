import type { ReactNode } from "react";

type Tone = "info" | "success" | "error";

const tones: Record<Tone, string> = {
  info: "border-brand bg-brand-tint text-navy",
  success: "border-success bg-white text-charcoal",
  error: "border-danger bg-white text-charcoal",
};

const labels: Record<Tone, string> = { info: "", success: "Done:", error: "Problem:" };

/**
 * Message panel. Success and error carry a text label as well as a coloured edge, so meaning
 * never depends on colour alone. Errors are announced immediately (role="alert").
 */
export function Notice({
  tone = "info",
  title,
  children,
  id,
  tabIndex,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  id?: string;
  tabIndex?: number;
}) {
  return (
    <div
      id={id}
      tabIndex={tabIndex}
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-card border border-l-4 px-4 py-3 ${tones[tone]}`}
    >
      {title && (
        <p className="font-semibold">
          {labels[tone] && <span className="sr-only">{labels[tone]} </span>}
          {title}
        </p>
      )}
      {children && <div className={title ? "mt-1 text-sm" : ""}>{children}</div>}
    </div>
  );
}
