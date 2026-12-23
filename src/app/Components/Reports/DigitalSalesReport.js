"use client";

// Digital products sold and downloaded in a date range (backend GET /api/digital/report,
// lib/digital/report.js). Admins, product editors, the CFO and accountants may see it.

import { useState } from "react";
import moment from "moment";
import * as XLSX from "xlsx";
import { FileDown, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { toastError } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const num = (v) => Number(v) || 0;
const count = (v) => num(v).toLocaleString();

export default function DigitalSalesReport({ currency = "₦" }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(() => moment().startOf("month").format("YYYY-MM-DD"));
  const [to, setTo] = useState(() => moment().format("YYYY-MM-DD"));
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(null); // { products, totals, from, to }
  const [error, setError] = useState("");

  const money = (v) => `${currency}${num(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const load = async (e) => {
    e?.preventDefault();
    if (!from || !to) return toastError("Pick both dates.");
    if (from > to) return toastError("The start date is after the end date.");
    setBusy(true);
    setError("");
    const r = await api.get(`/api/digital/report?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
    setBusy(false);
    if (!r.ok) {
      const msg = r.data?.error || r.error || "Couldn't load the report.";
      setReport(null);
      setError(msg);
      return toastError(msg);
    }
    return setReport({ products: r.data?.products || [], totals: r.data?.totals || {}, from, to });
  };

  const downloadExcel = () => {
    if (!report) return;
    const rows = report.products.map((p) => ({
      Product: p.product,
      "Items sold": num(p.items),
      [`Sales (${currency})`]: num(p.sales),
      Buyers: num(p.buyers),
      Downloads: num(p.downloads),
    }));
    rows.push({
      Product: "Total",
      "Items sold": num(report.totals.items),
      [`Sales (${currency})`]: num(report.totals.sales),
      Buyers: "",
      Downloads: num(report.totals.downloads),
    });
    const sheet = XLSX.utils.json_to_sheet(rows);
    sheet["!cols"] = [{ wch: 40 }, { wch: 12 }, { wch: 16 }, { wch: 10 }, { wch: 12 }];
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Digital products sold");
    XLSX.writeFile(book, `digital_products_sold_${report.from}_to_${report.to}.xlsx`);
  };

  const onOpenChange = (next) => {
    setOpen(next);
    if (next && !report && !busy) load();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        className="flex w-full items-center gap-3 rounded-md p-3 text-xs text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
      >
        <FileDown className="w-4 h-4 inline-block" aria-hidden="true" />
        Digital products sold
      </button>

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Digital products sold</DialogTitle>
            <DialogDescription>Items sold, sales, buyers and downloads of each digital product in the dates you pick.</DialogDescription>
          </DialogHeader>

          <form onSubmit={load} className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="dsr-from">From</Label>
              <Input id="dsr-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dsr-to">To</Label>
              <Input id="dsr-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
            </div>
            <Button type="submit" disabled={busy} className="gap-2">
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Show
            </Button>
            {report && report.products.length > 0 && (
              <Button type="button" variant="outline" onClick={downloadExcel} disabled={busy}>Download Excel</Button>
            )}
          </form>

          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : !report ? (
            <p className="text-sm text-muted-foreground">{busy ? "Loading…" : "Pick the dates and press Show."}</p>
          ) : report.products.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No digital products were sold in these dates.</p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="min-w-full text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Product</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">Items sold</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">Sales</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">Buyers</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">Downloads</th>
                  </tr>
                </thead>
                <tbody>
                  {report.products.map((p) => (
                    <tr key={p.productId} className="border-t border-border">
                      <td className="px-3 py-2">
                        {p.product}
                        {num(p.online) > 0 && <span className="ml-2 text-xs text-muted-foreground">({count(p.online)} online {num(p.online) === 1 ? "order" : "orders"})</span>}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{count(p.items)}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{money(p.sales)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{count(p.buyers)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{count(p.downloads)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-border font-semibold">
                  <tr>
                    <td className="px-3 py-2">Total</td>
                    <td className="px-3 py-2 text-right tabular-nums">{count(report.totals.items)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{money(report.totals.sales)}</td>
                    <td className="px-3 py-2" />
                    <td className="px-3 py-2 text-right tabular-nums">{count(report.totals.downloads)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
