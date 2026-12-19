"use client";

// Online-store loyalty points on this order (backend lib/store/loyalty.js; bill.loyalty): what was
// paid with points (and given back after a cancel or return), and what the order earns.

import { Gift } from "lucide-react";

const num = (n) => (Number(n) || 0).toLocaleString("en-NG");
const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (d) => (d ? new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }) : "");

export default function LoyaltyBanner({ bill }) {
  const l = bill?.loyalty;
  if (!l) return null;
  const spent = l.spent && l.spent.status === "paid" ? l.spent : null;
  const earn = l.earn && l.earn.points > 0 ? l.earn : null;
  if (!spent && !earn) return null;
  const earnText = earn
    ? earn.status === "ready"
      ? `earned ${num(earn.points)} points (${naira(earn.value)}), ready ${day(earn.readyOn)}`
      : earn.status === "void"
        ? "earned no points (cancelled or returned)"
        : `will earn ${num(earn.points)} points once the return period ends${earn.readyAt ? ` (${day(earn.readyAt)})` : ""}`
    : "";
  return (
    <section className="mb-6 rounded-md border-l-4 border-primary/60 bg-primary/5 px-4 py-3" aria-label="Loyalty points">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground"><Gift className="h-3.5 w-3.5" />Loyalty points</p>
      <ul className="mt-1 space-y-1 text-sm">
        {spent && (
          <li>
            Paid {naira(spent.amount)} with {num(spent.points)} points ({spent.ref || "points payment"})
            {spent.returned > 0 ? `; ${num(spent.returned)} points (${naira(spent.returnedAmount)}) given back` : ""}.
          </li>
        )}
        {earn && <li>This order {earnText}.</li>}
      </ul>
    </section>
  );
}
