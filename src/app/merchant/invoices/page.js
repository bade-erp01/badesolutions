"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import api from "@/portals/merchant/lib/api";
import { useLive, useReconnect } from "@/portals/merchant/lib/live";
import { RequireLogin, useSession } from "@/portals/merchant/lib/session";
import { salesDumpPdf } from "@/portals/merchant/lib/pdf";
import PdfButton from "@/portals/merchant/components/PdfButton";
import AppHeader from "@/portals/merchant/components/AppHeader";
import { Alert, Card, StatusBadge, day } from "@/portals/merchant/components/ui";

const LIMIT = 25;
const STATUSES = [
  ["all", "All"],
  ["pending", "Awaiting delivery"],
  ["delivered", "Delivered"],
  ["failed", "Not delivered"],
];
const iso = (d) => d.toISOString().slice(0, 10);

function Invoices() {
  const { me } = useSession();
  const params = useSearchParams();
  const [status, setStatus] = useState(params.get("status") || "all");
  const [from, setFrom] = useState(() => iso(new Date(Date.now() - 30 * 864e5)));
  const [to, setTo] = useState(() => iso(new Date()));
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const q = new URLSearchParams({ status, from, to, page: String(page), limit: String(LIMIT) });
    const r = await api.get(`/invoices?${q}`);
    if (r.ok) {
      setData(r.data);
      setError("");
    } else setError(r.error);
  }, [status, from, to, page]);

  useEffect(() => {
    load();
  }, [load]);

  // live: a delivery of your goods moved on
  useLive("invoice:delivery", load);
  useReconnect(load);

  const change = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-4 px-4 pb-12 pt-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Invoices</h1>
            <p className="text-sm text-p-muted">Invoices for your products and where each delivery is.</p>
          </div>
          <PdfButton
            label="Download sales dump"
            make={async () => {
              const r = await api.get(`/reports/sales-dump?${new URLSearchParams({ from, to })}`);
              if (!r.ok) throw new Error(r.error);
              await salesDumpPdf(r.data, me);
            }}
          />
        </div>

        <Card className="flex flex-wrap items-end gap-3 p-3">
          <label className="space-y-1 text-xs font-medium text-p-muted">
            From
            <input type="date" value={from} max={to} onChange={change(setFrom)} className="block h-10 rounded-lg border border-p-line bg-p-surface px-3 text-sm text-p-ink" />
          </label>
          <label className="space-y-1 text-xs font-medium text-p-muted">
            To
            <input type="date" value={to} min={from} onChange={change(setTo)} className="block h-10 rounded-lg border border-p-line bg-p-surface px-3 text-sm text-p-ink" />
          </label>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Delivery status">
            {STATUSES.map(([key, label]) => (
              <button
                key={key}
                onClick={() => {
                  setStatus(key);
                  setPage(1);
                }}
                aria-pressed={status === key}
                className={`h-10 rounded-lg px-3 text-sm font-semibold ${status === key ? "bg-p-ink text-white" : "border border-p-line bg-p-surface text-p-muted hover:text-p-ink"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </Card>

        {error && <Alert>{error}</Alert>}

        {!data ? (
          <p className="py-10 text-center text-sm text-p-muted">Loading…</p>
        ) : data.items.length === 0 ? (
          <Card className="px-6 py-12 text-center text-sm text-p-muted">No invoices for your products in this period.</Card>
        ) : (
          <Card>
            <ul className="divide-y divide-p-line">
              {data.items.map((inv) => (
                <li key={inv.id}>
                  <Link href={`/merchant/invoices/${inv.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-p-bg">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{inv.customerName}</p>
                      <p className="text-xs text-p-muted">
                        {inv.ref} · {day(inv.date)} · {inv.warehouseName} · {inv.lines} line{inv.lines === 1 ? "" : "s"}
                      </p>
                    </div>
                    <StatusBadge status={inv.delivery?.status || "not_assigned"} />
                    <ChevronRight className="h-4 w-4 shrink-0 text-p-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {data && data.pages > 1 && (
          <div className="flex items-center justify-center gap-3 text-sm">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-p-line bg-p-surface px-3 py-2 disabled:opacity-40">
              Previous
            </button>
            <span className="tabular-nums text-p-muted">
              Page {page} of {data.pages}
            </span>
            <button disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="rounded-lg border border-p-line bg-p-surface px-3 py-2 disabled:opacity-40">
              Next
            </button>
          </div>
        )}
      </main>
    </>
  );
}

export default function InvoicesPage() {
  return (
    <RequireLogin>
      <Suspense fallback={null}>
        <Invoices />
      </Suspense>
    </RequireLogin>
  );
}
