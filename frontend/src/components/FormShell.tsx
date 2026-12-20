import type { ReactNode } from "react";
import { AccentBar } from "@/components/AccentBar";
import { Card } from "@/components/Card";

/** Centred page layout for the account forms (login, register, reset…). */
export function FormShell({
  title,
  intro,
  children,
  footer,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="page-container py-10 sm:py-16">
      <div className="mx-auto max-w-md space-y-6">
        <div className="space-y-3">
          <AccentBar />
          <h1 className="text-3xl sm:text-4xl">{title}</h1>
          {intro && <div className="text-charcoal">{intro}</div>}
        </div>
        <Card className="p-6 sm:p-8">{children}</Card>
        {footer && <p className="text-center text-sm text-muted">{footer}</p>}
      </div>
    </div>
  );
}
