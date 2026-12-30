"use client";
import { useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ACCESS_HELP } from "@/lib/accessHelp";

/**
 * The name of a user access, with what it lets the person do on hover, keyboard focus or (on phones) a
 * tap. A span, not a button: it must still explain when the form around it is view only (disabled).
 *   <AccessLabel user={employee} field="raiseInvoice">Raise Invoice</AccessLabel>
 *   <AccessLabel user={employee} help={{ can, note }}>…</AccessLabel>
 */
export default function AccessLabel({ user, field, help = ACCESS_HELP[field], children }) {
  const [open, setOpen] = useState(false);
  if (!help) return <span className="text-sm font-medium">{children}</span>;
  const first = String(user?.firstName || "").trim();
  const name = first ? first.charAt(0).toUpperCase() + first.slice(1) : "This person";
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        {/* Radix closes a tooltip on press; here a press shows it, so phones can read it too */}
        <span
          role="button"
          tabIndex={0}
          onPointerDown={(e) => e.preventDefault()}
          onClick={(e) => { e.preventDefault(); setOpen(true); }}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(true); } }}
          className="cursor-help text-left text-sm font-medium underline decoration-dotted decoration-muted-foreground/60 underline-offset-4"
        >
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" align="start" sideOffset={6} collisionPadding={12} className="max-w-xs space-y-1.5 text-left text-wrap sm:max-w-sm">
        <p>{name} {help.can}</p>
        {help.note && <p><span className="font-semibold">Good to know: </span>{help.note}</p>}
      </TooltipContent>
    </Tooltip>
  );
}
