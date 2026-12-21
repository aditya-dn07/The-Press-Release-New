"use client";

import { useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { CloseIcon } from "@/components/icons";
import { useModal } from "@/lib/useModal";

const subscribe = () => () => {};

/**
 * Holds the archive filters (PRD 4.8). From 1024 px they sit in the filter bar. Below that a
 * "Filters" button opens them in a full-height drawer (a modal dialog). The fields stay inside
 * the search form either way, so "Apply filters" submits them. Before JavaScript loads they are
 * shown inline (the open button is hidden), so the form always works.
 */
export function FilterPanel({ active, children }: { active: number; children: ReactNode }) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const close = () => {
    setOpen(false);
    openButton.current?.focus();
  };
  useModal(open, panel, closeButton, close);

  // The same elements are rendered before and after hydration (only classes change), so React
  // keeps the fields: a filter chosen while the page was still loading is not lost.
  return (
    <>
      <button
        ref={openButton}
        type="button"
        hidden={!hydrated}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center gap-2 rounded-md border border-brand bg-white px-4 text-sm font-semibold text-brand hover:bg-brand-tint lg:hidden"
      >
        Filters
        {active > 0 && (
          <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-brand px-1.5 text-xs text-white">
            {active}
            <span className="sr-only"> active</span>
          </span>
        )}
      </button>

      {/* Inline from 1024 px; a drawer below that while open. */}
      <div
        className={
          !hydrated ? "" : open ? "fixed inset-0 z-50 lg:static lg:z-auto" : "hidden lg:block"
        }
      >
        {open && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-navy/40 lg:hidden"
            onClick={close}
          />
        )}
        <div
          ref={panel}
          role={open ? "dialog" : undefined}
          aria-modal={open ? true : undefined}
          aria-labelledby={open ? titleId : undefined}
          className={
            open
              ? "absolute inset-y-0 right-0 flex w-full max-w-sm flex-col overflow-y-auto bg-white shadow-xl lg:static lg:max-w-none lg:bg-transparent lg:shadow-none"
              : ""
          }
        >
          {open && (
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5 lg:hidden">
              <h2 id={titleId} className="text-lg">
                Filters
              </h2>
              <button
                ref={closeButton}
                type="button"
                onClick={close}
                className="inline-flex size-11 items-center justify-center rounded-md text-navy hover:bg-brand-tint"
              >
                <CloseIcon />
                <span className="sr-only">Close filters</span>
              </button>
            </div>
          )}
          <div className={open ? "p-4 lg:p-0" : ""}>{children}</div>
        </div>
      </div>
    </>
  );
}
