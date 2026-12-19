"use client";

// A long section folded behind a header you tap, in V5 on phones only. Everywhere else (V4,
// tablets, desktops) the section shows as it is and the header doesn't appear.
//   <Fold title="Sales charts" summary="Sales and cash received, by price list">…</Fold>

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Fold({ title, summary, className, children }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen((o) => !o);
          // maps measure themselves when shown (Leaflet listens for resize)
          requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
        }}
        className="hidden w-full items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-left v5:max-md:flex v5:max-md:min-h-14"
      >
        <span className="min-w-0">
          <span className="block font-medium">{title}</span>
          {summary && <span className="block truncate text-sm text-muted-foreground">{summary}</span>}
        </span>
        <ChevronDown className={cn("h-5 w-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      <div id={id} className={open ? "v5:max-md:mt-3" : "v5:max-md:hidden"}>
        {children}
      </div>
    </div>
  );
}
