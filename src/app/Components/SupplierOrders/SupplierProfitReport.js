"use client";

// Profit per supplier on products supplied to order (backend GET /api/supplier-orders/profit,
// lib/dropship/report.js). Cost = the buying price on the supplier order; a sale counts when the
// supplier marks it sent; sales are the items after discount, without VAT or delivery.
// Admins, the CFO and accountants.

import { Fragment, useState } from "react";
import moment from "moment";
import * as XLSX from "xlsx";
import { ChevronDown, ChevronRight, Loader2, TrendingUp } from "lucide-react";
import api from "@/lib/api";
import { toastError } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const num = (v) => Number(v) || 0;
const count = (v) => num(v).toLocaleString();

export const canSeeSupplierProfit = (u) => Boolean(u && (u.isAdmin || u.isCFO || u.isAccountant));

export default function SupplierProfitReport({ currency = "₦", vendor = "" }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(() => moment().startOf("month").format("YYYY-MM-DD"));
  const [to, setTo] = useState(() => moment().format("YYYY-MM-DD"));
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState({});

  const money = (v) => `${num(v) < 0 ? "-" : ""}${currency}${Math.abs(num(v)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const margin = (m) => (m === null || m === undefined ? "—" : `${num(m).toFixed(1)}%`);

  const load = async (e) => {
    e?.preventDefault();
    if (!from || !to) return toastError("Pick both dates.");
    if (from > to) return toastError("The start date is after the end date.");
    setBusy(true);
    setError("");
    const q = new URLSearchParams({ from, to, ...(vendor ? { vendor } : {}) });
    const r = await api.get(`/api/supplier-orders/profit?${q.toString()}`);
    setBusy(false);
    if (!r.ok) {
      const msg = r.data?.error || r.error || "Couldn't load the report.";
      setReport(null);
      setError(msg);
      return toastError(msg);
    }
    setExpanded({});
    return setReport({ suppliers: r.data?.suppliers || [], totals: r.data?.totals || {}, note: r.data?.note || "", from, to });
  };

  const downloadExcel = () => {
    if (!report) return;
    const rows = [];
    for (const s of report.suppliers) {
      rows.push({ Supplier: s.supplier || "(no name)", Product: "", Orders: num(s.orders), Items: num(s.items), [`Sales (${currency})`]: num(s.sales), [`Cost (${currency})`]: num(s.cost), [`Profit (${currency})`]: num(s.profit), "Margin %": s.margin ?? "" });
      for (const p of s.products || []) rows.push({ Supplier: "", Product: p.product, Orders: "", Items: num(p.items), [`Sales (${currency})`]: num(p.sales), [`Cost (${currency})`]: num(p.cost), [`Profit (${currency})`]: num(p.profit), "Margin %": p.margin ?? "" });
    }
    const t = report.totals;
    rows.push({ Supplier: "Total", Product: "", Orders: num(t.orders), Items: num(t.items), [`Sales (${currency})`]: num(t.sales), [`Cost (${currency})`]: num(t.cost), [`Profit (${currency})`]: num(t.profit), "Margin %": t.margin ?? "" });
    const sheet = XLSX.utils.json_to_sheet(rows);
    sheet["!cols"] = [{ wch: 30 }, { wch: 34 }, { wch: 8 }, { wch: 8 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 10 }];
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Profit per supplier");
    XLSX.writeFile(book, `profit_per_supplier_${report.from}_to_${report.to}.xlsx`);
  };

  const onOpenChange = (next) => {
    setOpen(next);
    if (next && !report && !busy) load();
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => onOpenChange(true)} className="gap-2">
        <TrendingUp className="h-4 w-4" aria-hidden="true" /> Profit per supplier
      </Button>

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Profit per supplier</DialogTitle>
            <DialogDescription>
              Orders the supplier marked sent in these dates. Sales are the items after discount, without VAT or delivery; cost is the price on the supplier order.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={load} className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="spr-from">From</Label>
              <Input id="spr-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="spr-to">To</Label>
              <Input id="spr-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
            </div>
            <Button type="submit" disabled={busy} className="gap-2">
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Show
            </Button>
            {report && report.suppliers.length > 0 && (
              <Button type="button" variant="outline" onClick={downloadExcel} disabled={busy}>Download Excel</Button>
            )}
          </form>

          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : !report ? (
            <p className="text-sm text-muted-foreground">{busy ? "Loading…" : "Pick the dates and press Show."}</p>
          ) : report.suppliers.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No supplier marked an order sent in these dates.</p>
          ) : (
            <>
              {report.note && <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">{report.note}</p>}
              <div className="max-h-[60vh] overflow-auto rounded-md border border-border">
                <table className="min-w-full text-sm">
                  <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold">Supplier</th>
                      <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">Orders</th>
                      <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">Items</th>
                      <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">Sales</th>
                      <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">Cost</th>
                      <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">Profit</th>
                      <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">Margin</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.suppliers.map((s) => (
                      <Fragment key={s.vendorId}>
                        <tr className="cursor-pointer border-t border-border hover:bg-muted/40" onClick={() => setExpanded((x) => ({ ...x, [s.vendorId]: !x[s.vendorId] }))}>
                          <td className="px-3 py-2 font-medium">
                            <button type="button" className="flex items-center gap-1 text-left" aria-expanded={Boolean(expanded[s.vendorId])}>
                              {expanded[s.vendorId] ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronRight className="h-4 w-4" aria-hidden="true" />}
                              {s.supplier || "(no name)"}
                            </button>
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">{count(s.orders)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{count(s.items)}</td>
                          <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{money(s.sales)}</td>
                          <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{money(s.cost)}</td>
                          <td className={`whitespace-nowrap px-3 py-2 text-right tabular-nums ${num(s.profit) < 0 ? "text-destructive" : ""}`}>{money(s.profit)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{margin(s.margin)}</td>
                        </tr>
                        {expanded[s.vendorId] && (s.products || []).map((p) => (
                          <tr key={`${s.vendorId}-${p.productId}`} className="bg-muted/20 text-xs">
                            <td className="py-1.5 pl-9 pr-3">{p.product}</td>
                            <td className="px-3 py-1.5" />
                            <td className="px-3 py-1.5 text-right tabular-nums">{count(p.items)}</td>
                            <td className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums">{money(p.sales)}</td>
                            <td className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums">{money(p.cost)}</td>
                            <td className={`whitespace-nowrap px-3 py-1.5 text-right tabular-nums ${num(p.profit) < 0 ? "text-destructive" : ""}`}>{money(p.profit)}</td>
                            <td className="px-3 py-1.5 text-right tabular-nums">{margin(p.margin)}</td>
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
                  <tfoot className="border-t-2 border-border font-semibold">
                    <tr>
                      <td className="px-3 py-2">Total</td>
                      <td className="px-3 py-2 text-right tabular-nums">{count(report.totals.orders)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{count(report.totals.items)}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{money(report.totals.sales)}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{money(report.totals.cost)}</td>
                      <td className={`whitespace-nowrap px-3 py-2 text-right tabular-nums ${num(report.totals.profit) < 0 ? "text-destructive" : ""}`}>{money(report.totals.profit)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{margin(report.totals.margin)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
