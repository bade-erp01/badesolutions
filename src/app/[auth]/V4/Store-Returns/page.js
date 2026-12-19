"use client";

// Return requests from the online store (backend controllers/storeReturns.js, lib/store/returns.js;
// docs/store-returns.md). Admins and staff who can return invoices.
//   GET /api/store-returns?status=open|requested|approved|received|declined|rejected|cancelled|
// Each opens its own page to approve or decline, mark the items received and see the refund.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw, RotateCcw } from "lucide-react";
import api from "@/lib/api";
import { useErpBase } from "@/lib/useErpBase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { naira, day, STATUS, REFUND } from "./returnsShared";

const FILTERS = [
  { key: "open", label: "Open" },
  { key: "requested", label: "New" },
  { key: "received", label: "Received" },
  { key: "", label: "All" },
];

export default function StoreReturnsPage() {
  const base = useErpBase();
  const [filter, setFilter] = useState("open");
  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await api.get(`/api/store-returns?status=${encodeURIComponent(filter)}&t=${Date.now()}`);
    setLoading(false);
    if (!r.ok) {
      setRows([]);
      return toast.error(r.data?.error || r.error || "Couldn't load return requests");
    }
    setRows(r.data.requests || []);
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold sm:text-2xl"><RotateCcw className="h-5 w-5" aria-hidden="true" />Return requests</h1>
          <p className="text-sm text-muted-foreground">Shoppers asking to return items from online-store orders. Rules in Settings → Store returns.</p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-2">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refresh
        </Button>
      </div>

      <div role="tablist" aria-label="Show" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key || "all"}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`h-8 rounded-full border px-3 text-sm ${filter === f.key ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {rows === null ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No return requests here.</p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {rows.map((r) => {
            const s = STATUS[r.status] || { label: r.status, variant: "outline" };
            return (
              <li key={r.id}>
                <Link href={`${base}/Store-Returns/${r.billId}/${r.id}`} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 py-3 hover:bg-muted/50">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {r.customerName || "A customer"} · R{r.no} on order {r.billReferenceNo || "—"}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">{r.items}</p>
                    <p className="text-xs text-muted-foreground">
                      {day(r.requestedAt)} · {r.reason} · {r.method === "collect" ? "to collect" : "drop off"}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 text-right">
                    <Badge variant={s.variant}>{s.label}</Badge>
                    {r.refundStatus && r.refundStatus !== "none" && (
                      <span className="text-xs text-muted-foreground">{REFUND[r.refundStatus] || r.refundStatus} · {naira(r.refund)}</span>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
