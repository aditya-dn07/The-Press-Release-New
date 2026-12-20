// Inline SVG icons (no icon library). Decorative by default: pair them with visible text.

type IconProps = { className?: string };

export function ChevronRight({ className = "size-5 shrink-0 text-brand" }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M8 5l5 5-5 5" />
    </svg>
  );
}
