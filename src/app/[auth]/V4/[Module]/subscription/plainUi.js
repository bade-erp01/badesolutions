"use client";

// Plain HTML + Tailwind building blocks for the Subscriptions pages (no shadcn/ui, except its
// Switch, which the plan page imports itself). Same look as the rest of the app.

import { useEffect, useId, useRef } from "react";

export const cardCls = "rounded-lg border bg-card text-card-foreground shadow-sm";
export const cardHeaderCls = "flex flex-col space-y-1.5 p-6";
export const cardTitleCls = "font-semibold leading-none tracking-tight";
export const cardContentCls = "p-6 pt-0";

export const inputCls =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
export const selectCls = inputCls;
export const textareaCls =
  "flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
export const labelCls = "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70";
export const checkboxCls = "h-4 w-4 shrink-0 rounded border border-primary accent-primary cursor-pointer";

const btnBase =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";
const btnSize = { default: "h-10 px-4 py-2", sm: "h-9 rounded-md px-3" };
const btnVariant = {
  default: "bg-primary text-primary-foreground hover:bg-primary/90",
  outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
  destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
  green: "bg-emerald-600 text-white hover:bg-emerald-700",
};
export const btn = (variant = "default", size = "default", extra = "") => `${btnBase} ${btnSize[size]} ${btnVariant[variant]} ${extra}`;

const badgeBase = "inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold";
const badgeVariant = {
  default: "border-transparent bg-primary text-primary-foreground",
  secondary: "border-transparent bg-secondary text-secondary-foreground",
  destructive: "border-transparent bg-destructive text-destructive-foreground",
  outline: "text-foreground",
  green: "border-transparent bg-emerald-600 text-white",
  amber: "border-transparent bg-amber-600 text-white",
};
export const badge = (variant = "default", extra = "") => `${badgeBase} ${badgeVariant[variant] || badgeVariant.default} ${extra}`;

export const tableCls = "w-full caption-bottom text-sm";
export const theadRowCls = "border-b";
export const thCls = "h-12 px-4 text-left align-middle font-medium text-muted-foreground";
export const trCls = "border-b transition-colors hover:bg-muted/50";
export const tdCls = "p-4 align-middle";

/**
 * A plain modal: dark backdrop, closes on Escape or a click outside (unless `busy`), page scroll
 * locked while open, focus moved into it and back afterwards.
 */
export function Modal({ open, onClose, title, description, children, footer, className = "sm:max-w-md", busy = false }) {
  const panel = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onClose?.();
    };
    window.addEventListener("keydown", onKey);
    const first = panel.current?.querySelector("input, select, textarea, button, [tabindex]:not([tabindex='-1'])");
    (first || panel.current)?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      if (before && typeof before.focus === "function") before.focus();
    };
  }, [open, busy, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose?.();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={`relative grid w-full gap-4 rounded-lg border bg-background p-6 shadow-lg outline-none max-h-[90dvh] overflow-y-auto ${className}`}
      >
        <button
          type="button"
          aria-label="Close"
          onClick={() => !busy && onClose?.()}
          className="absolute right-4 top-4 rounded-sm opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
        <div className="flex flex-col space-y-1.5 pr-6 text-left">
          <h2 id={titleId} className="text-lg font-semibold leading-none tracking-tight">{title}</h2>
          {description && <p id={descId} className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {children}
        {footer && <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>}
      </div>
    </div>
  );
}
