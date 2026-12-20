import { useId, type ComponentProps, type ReactNode } from "react";

type FieldProps = {
  label: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  /** Fixed id for the control, so other parts of the page can link to it. */
  id?: string;
  /** Shown at the right of the label, e.g. a character count. */
  aside?: ReactNode;
  children: (ids: {
    id: string;
    labelId: string;
    describedBy?: string;
    invalid: boolean;
  }) => ReactNode;
};

/** Label, optional hint and error message wired to one control for screen readers. */
export function Field({
  label,
  required = false,
  hint,
  error,
  id: fixedId,
  aside,
  children,
}: FieldProps) {
  const generatedId = useId();
  const id = fixedId ?? generatedId;
  const labelId = `${id}-label`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label id={labelId} htmlFor={id} className="block text-sm font-semibold text-navy">
          {label}
          {required && <span className="font-normal text-muted"> (required)</span>}
        </label>
        {aside && <span className="shrink-0 text-sm text-muted">{aside}</span>}
      </div>
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {children({ id, labelId, describedBy, invalid: Boolean(error) })}
      {error && (
        <p id={errorId} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

type InputProps = ComponentProps<"input"> & { invalid?: boolean };

export function Input({ invalid = false, className = "", ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={`block min-h-11 w-full rounded-md border bg-white px-3 py-2 text-base text-charcoal placeholder:text-muted ${
        invalid ? "border-danger" : "border-line"
      } ${className}`}
      {...props}
    />
  );
}

const controlClass = (invalid: boolean) =>
  `block w-full rounded-md border bg-white px-3 py-2 text-base text-charcoal placeholder:text-muted ${
    invalid ? "border-danger" : "border-line"
  }`;

type TextareaProps = ComponentProps<"textarea"> & { invalid?: boolean };

export function Textarea({ invalid = false, className = "", rows = 4, ...props }: TextareaProps) {
  return (
    <textarea
      rows={rows}
      aria-invalid={invalid || undefined}
      className={`${controlClass(invalid)} min-h-24 ${className}`}
      {...props}
    />
  );
}

type SelectProps = ComponentProps<"select"> & { invalid?: boolean };

export function Select({ invalid = false, className = "", children, ...props }: SelectProps) {
  return (
    <select
      aria-invalid={invalid || undefined}
      className={`${controlClass(invalid)} min-h-11 ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}
