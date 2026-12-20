import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "danger";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold no-underline transition-colors active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50";

// Hover colours are repeated with `hover:` so the base `a` colour rule never wins.
const variants: Record<Variant, string> = {
  primary: "bg-navy text-white hover:bg-navy-dark hover:text-white",
  secondary: "border border-brand bg-white text-brand hover:bg-brand-tint hover:text-brand-dark",
  danger: "bg-danger text-white hover:opacity-90 hover:text-white",
};

export function buttonClass(variant: Variant = "primary") {
  return `${base} ${variants[variant]}`;
}

type ButtonProps = ComponentProps<"button"> & { variant?: Variant };

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return <button type={type} className={`${buttonClass(variant)} ${className}`} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: Variant };

export function ButtonLink({ variant = "primary", className = "", ...props }: ButtonLinkProps) {
  return <Link className={`${buttonClass(variant)} ${className}`} {...props} />;
}
