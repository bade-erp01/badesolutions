"use client";

// One supplier order: items at buying price, where it goes, carrier and tracking, history, and
// (staff who can act) the buttons for its state. The order is a row of GET /api/supplier-orders.

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OWED_FAILED, SUPPLY_STATES, SupplierOrderActions, naira, qtyOf, when } from "./shared";
import SupplierCourier from "./SupplierCourier";

export function SupplyStateBadge({ state }) {
  const s = SUPPLY_STATES[state] || { label: state || "—", cls: "" };
  return <Badge className={`border-none font-medium ${s.cls}`}>{s.label}</Badge>;
}

export default function SupplierOrderDialog({ order, open, onOpenChange, canAct = false, onChanged, invoiceHref, vendorHref }) {
  const o = order;
  return (
    <Dialog open={open && Boolean(o)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        {o && (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                {o.reference} <SupplyStateBadge state={o.state} />
              </DialogTitle>
              <DialogDescription>
                {o.supplier ? `${o.supplier} sends these items straight to the customer.` : "The supplier sends these items straight to the customer."}
              </DialogDescription>
            </DialogHeader>

            {o.owedPosted === "failed" && (
              <p role="alert" className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm font-medium text-red-600 dark:text-red-400">
                {OWED_FAILED}
              </p>
            )}

            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-md border border-border p-3">
                <p className="text-xs font-medium text-muted-foreground">Send to</p>
                <p className="font-medium">{o.shipTo?.name || "—"}</p>
                {o.shipTo?.phone && <p>{o.shipTo.phone}</p>}
                <p className="whitespace-pre-line text-muted-foreground">{o.shipTo?.address || "No address given"}</p>
              </div>
              <div className="space-y-1 rounded-md border border-border p-3">
                {o.billRef !== undefined && (
                  <p>
                    <span className="text-muted-foreground">Invoice: </span>
                    {invoiceHref ? <Link href={invoiceHref} className="underline">{o.billRef || "Open the order"}</Link> : o.billRef || "—"}
                  </p>
                )}
                {o.customerName && (
                  <p>
                    <span className="text-muted-foreground">Customer: </span>
                    {o.customerName}
                  </p>
                )}
                <p>
                  <span className="text-muted-foreground">Created: </span>
                  {when(o.createdAt)}
                </p>
                {(o.carrier || o.tracking) && (
                  <p>
                    <span className="text-muted-foreground">Carrier / tracking: </span>
                    {[o.carrier, o.tracking].filter(Boolean).join(" · ")}
                  </p>
                )}
                {o.sentAt && (
                  <p>
                    <span className="text-muted-foreground">Sent: </span>
                    {when(o.sentAt)}
                  </p>
                )}
                {o.deliveredAt && (
                  <p>
                    <span className="text-muted-foreground">Delivered: </span>
                    {when(o.deliveredAt)}
                  </p>
                )}
                {o.declinedReason && (
                  <p className="text-destructive">
                    <span className="font-medium">Declined: </span>
                    {o.declinedReason}
                  </p>
                )}
                {o.reassignedTo && <p className="text-muted-foreground">Given to another supplier.</p>}
              </div>
            </div>

            <div className="overflow-x-auto rounded-md border border-border">
              <table className="min-w-full text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Item</th>
                    <th className="px-3 py-2 text-left font-medium">Quantity</th>
                    <th className="px-3 py-2 text-right font-medium">Buying price</th>
                    <th className="px-3 py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(o.items || []).map((it, i) => (
                    <tr key={`${it.code}-${i}`}>
                      <td className="px-3 py-2">
                        <p className="font-medium">{it.name}</p>
                        {it.code && <p className="text-xs text-muted-foreground">{it.code}</p>}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">{qtyOf(it)}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">{naira(it.buyingPrice)}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">{naira(it.total)}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold">
                    <td className="px-3 py-2" colSpan={3}>Total</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">{naira(o.total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {(o.history || []).length > 0 && (
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">History</p>
                <ol className="space-y-1 text-sm">
                  {o.history.map((h, i) => (
                    <li key={`${h.state}-${i}`} className="flex flex-wrap gap-x-2">
                      <span className="font-medium">{SUPPLY_STATES[h.state]?.label || h.state}</span>
                      <span className="text-muted-foreground">{when(h.at)}</span>
                      {h.note && <span className="text-muted-foreground">· {h.note}</span>}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <SupplierCourier orderId={o.id} state={o.state} canAct={canAct} vendorHref={vendorHref} onChanged={onChanged} />

            {canAct && <SupplierOrderActions order={o} onChanged={onChanged} />}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
