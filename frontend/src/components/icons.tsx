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

export function CheckIcon({ className = "size-5 shrink-0" }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M4.5 10.5l3.5 3.5 7.5-8" />
    </svg>
  );
}

export function LockIcon({ className = "size-5 shrink-0" }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="4" y="9" width="12" height="8" rx="1.5" />
      <path d="M7 9V6.5a3 3 0 016 0V9" />
    </svg>
  );
}

function StrokeIcon({ className, children }: { className: string; children: React.ReactNode }) {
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
      {children}
    </svg>
  );
}

export function SearchIcon({ className = "size-5 shrink-0" }: IconProps) {
  return (
    <StrokeIcon className={className}>
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="M13 13l4.5 4.5" />
    </StrokeIcon>
  );
}

export function MenuIcon({ className = "size-6 shrink-0" }: IconProps) {
  return (
    <StrokeIcon className={className}>
      <path d="M3 5.5h14M3 10h14M3 14.5h14" />
    </StrokeIcon>
  );
}

export function CloseIcon({ className = "size-6 shrink-0" }: IconProps) {
  return (
    <StrokeIcon className={className}>
      <path d="M5 5l10 10M15 5L5 15" />
    </StrokeIcon>
  );
}

export function ChevronDown({ className = "size-4 shrink-0" }: IconProps) {
  return (
    <StrokeIcon className={className}>
      <path d="M5 8l5 5 5-5" />
    </StrokeIcon>
  );
}
