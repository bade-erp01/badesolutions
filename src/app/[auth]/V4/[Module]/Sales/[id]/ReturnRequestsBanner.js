"use client";

// Online-store return requests on this order (backend lib/store/returns.js): each with its status
// and refund, linking to its page (Return requests) where staff answer it.

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { useErpBase } from "@/lib/useErpBase";
import { naira, STATUS, REFUND } from "../../../Store-Returns/returnsShared";

export default function ReturnRequestsBanner({ bill }) {
  const base = useErpBase();
  const list = Array.isArray(bill?.returnRequests) ? bill.returnRequests : [];
  if (!list.length) return null;
  const open = list.some((r) => ["requested", "approved", "collecting", "collected"].includes(r.status) || (r.refund && ["due", "due-by-hand", "failed", "unknown", "sent"].includes(r.refund.status)));
  return (
    <section
      className={`mb-6 rounded-md border-l-4 px-4 py-3 ${open ? "border-amber-500 bg-amber-50 dark:bg-amber-950/30" : "border-border bg-muted/50"}`}
      aria-label="Return requests"
    >
      <p className="flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground"><RotateCcw className="h-3.5 w-3.5" />Online-store returns</p>
      <ul className="mt-1 space-y-1 text-sm">
        {list.map((r) => (
          <li key={String(r._id)}>
            <Link href={`${base}/Store-Returns/${bill._id}/${r._id}`} className="font-medium text-primary hover:underline">R{r.no}</Link>
            {" "}· {(STATUS[r.status] || { label: r.status }).label} · {r.reason}
            {r.refund && r.refund.status && r.refund.status !== "none" ? ` · ${REFUND[r.refund.status] || r.refund.status} ${naira(r.refund.amount)}` : ""}
          </li>
        ))}
      </ul>
    </section>
  );
}
