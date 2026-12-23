"use client";

// "Supplied to order" on an invoice with products the vendor sends straight to the customer
// (backend controllers/supplierOrders.js):
//   GET  /api/bills/:id/supplier-orders           the invoice's supplier orders
//   POST /api/bills/:id/supplier-orders/create    make them now (a paid invoice that has none yet)
// Each order opens the same detail as the Supplier orders page.

import { useCallback, useEffect, useState } from "react";
import { Loader2, Send, Truck } from "lucide-react";
import api from "@/lib/api";
import { useErpBase } from "@/lib/useErpBase";
import { confirm, toastError, toastSuccess, wait } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import SupplierOrderDialog, { SupplyStateBadge } from "@/app/Components/SupplierOrders/SupplierOrderDialog";
import { OWED_FAILED, SupplierOrderActions, naira } from "@/app/Components/SupplierOrders/shared";

export default function SupplierOrdersPanel({ billId, billStatus, problems = [], canAct = false }) {
  const [view, setView] = useState({ loading: true, rows: [], error: "" });
  const [openId, setOpenId] = useState(null);
  const erpBase = useErpBase();
  const base = `/api/bills/${encodeURIComponent(billId)}/supplier-orders`;

  const load = useCallback(async () => {
    const r = await api.get(base);
    if (!r.ok) return setView({ loading: false, rows: [], error: r.data?.error || r.error || "Couldn't load the supplier orders." });
    return setView({ loading: false, rows: Array.isArray(r.data) ? r.data : [], error: "" });
  }, [base]);
  useEffect(() => {
    load();
  }, [load]);

  const createNow = async () => {
    const ok = await confirm({
      title: "Send to suppliers now?",
      text: "Each supplier gets an order for its items on this invoice. The invoice must be paid in full.",
      confirmText: "Send to suppliers",
    });
    if (!ok) return;
    wait("Sending…");
    const r = await api.post(`${base}/create`, {});
    if (!r.ok) return toastError(r.data?.error || r.error || "That didn't work. Try again.");
    const made = r.data?.created?.length || 0;
    const more = (r.data?.problems || []).join("; ");
    if (more) toastError(`${made} supplier order${made === 1 ? "" : "s"} made. Not done: ${more}.`);
    else toastSuccess(`${made} supplier order${made === 1 ? "" : "s"} made.`);
    return load();
  };

  const rows = view.rows;
  const selected = rows.find((r) => r.id === openId) || null;

  return (
    <section className="mb-6 rounded-lg border border-border bg-card p-4 sm:p-6" aria-labelledby="invoice-supplied">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="invoice-supplied" className="flex items-center gap-2 text-base font-semibold">
            <Truck className="h-4 w-4" aria-hidden="true" /> Supplied to order
          </h3>
          <p className="text-sm text-muted-foreground">Items the supplier sends straight to the customer once this invoice is paid.</p>
        </div>
        {canAct && !view.loading && !view.error && rows.length === 0 && billStatus !== "Cancelled" && (
          <Button type="button" size="sm" onClick={createNow} className="gap-1">
            <Send className="h-4 w-4" aria-hidden="true" /> Send to suppliers now
          </Button>
        )}
      </div>

      {problems.length > 0 && (
        <p className="mt-4 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          Not sent: {problems.join("; ")}.
        </p>
      )}

      {view.loading ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading…
        </p>
      ) : view.error ? (
        <p className="mt-4 text-sm text-destructive">{view.error}</p>
      ) : rows.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
          No supplier orders yet. They are made when the invoice is paid in full.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((o) => (
            <li key={o.id} className="rounded-md border border-border">
              <button type="button" onClick={() => setOpenId(o.id)} className="flex w-full flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-3 py-2 text-left hover:bg-muted/60">
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {o.reference} <SupplyStateBadge state={o.state} />
                  <span className="font-normal text-muted-foreground">{o.supplier || "Unknown supplier"}</span>
                </span>
                <span className="text-sm font-medium">{naira(o.total)}</span>
              </button>
              <div className="space-y-2 px-3 py-2 text-sm">
                <p className="text-muted-foreground">{(o.items || []).map((i) => `${i.name} × ${i.pieces}`).join(", ")}</p>
                {(o.carrier || o.tracking) && <p>{[o.carrier, o.tracking].filter(Boolean).join(" · ")}</p>}
                {o.declinedReason && <p className="text-destructive">Declined: {o.declinedReason}</p>}
                {o.owedPosted === "failed" && <p role="alert" className="font-medium text-red-600 dark:text-red-400">{OWED_FAILED}</p>}
                {canAct && <SupplierOrderActions order={o} onChanged={load} />}
              </div>
            </li>
          ))}
        </ul>
      )}

      <SupplierOrderDialog order={selected} open={Boolean(selected)} onOpenChange={(v) => !v && setOpenId(null)} canAct={canAct} onChanged={load} vendorHref={selected?.vendorId ? `${erpBase}/vendor/vendor/${selected.vendorId}` : undefined} />
    </section>
  );
}
