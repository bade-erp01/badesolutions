"use client";

// Supplier orders: products supplied to order, which the vendor sends straight to the customer
// once the invoice or online order is paid (backend controllers/supplierOrders.js).
//   GET /api/supplier-orders?state=&vendor=
// Reached from the Purchases / Vendors / Stores menus and Ctrl+K ("Supplier orders").

import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, Truck } from "lucide-react";
import api from "@/lib/api";
import { useUser } from "@/components/UserProvider";
import { useErpBase } from "@/lib/useErpBase";
import { toastError } from "@/lib/feedback";
import BackButton from "@/app/Components/BackBotton";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import SupplierOrderDialog, { SupplyStateBadge } from "@/app/Components/SupplierOrders/SupplierOrderDialog";
import SupplierProfitReport, { canSeeSupplierProfit } from "@/app/Components/SupplierOrders/SupplierProfitReport";
import { STATE_TABS, canActSupplierOrders, canSeeSupplierOrders, day, naira } from "@/app/Components/SupplierOrders/shared";
import { businessCurrency } from "@/lib/currency";

export default function SupplierOrdersPage() {
  const base = useErpBase();
  const { user } = useUser();
  const me = user?.user;
  const canSee = canSeeSupplierOrders(me);
  const canAct = canActSupplierOrders(me);

  const [state, setState] = useState("new");
  const [vendor, setVendor] = useState("");
  const [vendors, setVendors] = useState([]);
  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null); // the open row (kept when it leaves the tab)

  const load = useCallback(async () => {
    if (!canSee) return;
    setLoading(true);
    const q = new URLSearchParams({ state, vendor });
    const r = await api.get(`/api/supplier-orders?${q.toString()}`);
    setLoading(false);
    if (!r.ok) {
      setRows([]);
      return toastError(r.data?.error || r.error || "Couldn't load the supplier orders.");
    }
    setRows(Array.isArray(r.data) ? r.data : []);
  }, [state, vendor, canSee]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!canSee) return;
    api.get("/api/Vendors").then((r) => {
      if (r.ok && Array.isArray(r.data)) setVendors(r.data.filter((v) => v && v._id).sort((a, b) => String(a.Name || "").localeCompare(String(b.Name || ""))));
    });
  }, [canSee]);

  if (!canSee) {
    return (
      <div className="mx-auto w-full max-w-5xl p-4 sm:p-6">
        <BackButton />
        <p className="mt-4 rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">You can&apos;t see supplier orders.</p>
      </div>
    );
  }

  // after a change: the list again, and the open order as it is now (any state)
  const changed = async () => {
    const open = selected;
    await load();
    if (!open) return;
    const r = await api.get(`/api/supplier-orders?${new URLSearchParams({ vendor: open.vendorId || "" }).toString()}`);
    const now = r.ok && Array.isArray(r.data) ? r.data.find((x) => x.id === open.id) : null;
    if (now) setSelected(now);
  };

  const failed = (rows || []).filter((r) => r.owedPosted === "failed").length;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
      <BackButton />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold sm:text-2xl">
            <Truck className="h-5 w-5" aria-hidden="true" /> Supplier orders
          </h1>
          <p className="text-sm text-muted-foreground">Products supplied to order. Each supplier sends its items straight to the customer once the order is paid.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canSeeSupplierProfit(me) && <SupplierProfitReport currency={businessCurrency(user?.business).Symbol} vendor={vendor} />}
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refresh
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div role="tablist" aria-label="Show" className="flex flex-wrap gap-2">
          {STATE_TABS.map(([key, label]) => (
            <button
              key={key || "all"}
              type="button"
              role="tab"
              aria-selected={state === key}
              onClick={() => setState(key)}
              className={`h-8 rounded-full border px-3 text-sm ${state === key ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Supplier
          <select
            value={vendor}
            onChange={(e) => setVendor(e.target.value)}
            className="h-9 min-w-[12rem] rounded-md border border-input bg-background px-3 text-sm text-foreground"
          >
            <option value="">All suppliers</option>
            {vendors.map((v) => (
              <option key={v._id} value={String(v._id)}>
                {v.Name || "Unnamed supplier"}
              </option>
            ))}
          </select>
        </label>
      </div>

      {failed > 0 && (
        <p role="alert" className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm font-medium text-red-600 dark:text-red-400">
          {failed === 1 ? "1 order: what" : `${failed} orders: what`} the supplier is owed wasn&apos;t recorded — contact BADE support.
        </p>
      )}

      {rows === null ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No supplier orders here.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <Table className="min-w-[56rem]">
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Invoice ref</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Items</TableHead>
                <TableHead className="text-right">Total (buying price)</TableHead>
                <TableHead>State</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow
                  key={r.id}
                  tabIndex={0}
                  onClick={() => setSelected(r)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(r);
                    }
                  }}
                  className="cursor-pointer hover:bg-muted/50"
                >
                  <TableCell className="font-medium">
                    {r.reference}
                    {r.owedPosted === "failed" && <span className="ml-2 text-xs font-semibold text-red-600">Not recorded</span>}
                  </TableCell>
                  <TableCell>{r.customerName || "—"}</TableCell>
                  <TableCell>{r.billRef || "—"}</TableCell>
                  <TableCell>{r.supplier || "—"}</TableCell>
                  <TableCell className="max-w-[16rem] truncate" title={(r.items || []).map((i) => i.name).join(", ")}>
                    {(r.items || []).map((i) => i.name).join(", ") || "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right">{naira(r.total)}</TableCell>
                  <TableCell>
                    <SupplyStateBadge state={r.state} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{day(r.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <SupplierOrderDialog
        order={selected}
        open={Boolean(selected)}
        onOpenChange={(o) => !o && setSelected(null)}
        canAct={canAct}
        onChanged={changed}
        invoiceHref={selected?.billId ? `${base}/Sales/Sales/${selected.billId}` : undefined}
        vendorHref={selected?.vendorId ? `${base}/vendor/vendor/${selected.vendorId}` : undefined}
      />
    </div>
  );
}
