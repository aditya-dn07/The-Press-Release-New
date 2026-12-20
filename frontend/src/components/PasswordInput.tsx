"use client";

import { useState, type ComponentProps } from "react";
import { Input } from "@/components/Field";

/** Password field with a Show/Hide toggle. Paste and password managers keep working. */
export function PasswordInput(props: Omit<ComponentProps<typeof Input>, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className="pr-20" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-pressed={visible}
        aria-controls={props.id}
        className="absolute inset-y-0 right-0 min-w-16 rounded-r-md px-3 text-sm font-semibold text-brand hover:text-brand-dark"
      >
        {visible ? "Hide" : "Show"}
        <span className="sr-only"> password</span>
      </button>
    </div>
  );
}
