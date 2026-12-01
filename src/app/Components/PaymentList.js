"use client";

// Customer payments across every channel (backend: lib/payments/view.js list,
// GET /api/payments/list). Filtered and paged on the server, so nothing is cut off (the page used
// to receive the latest 5,000 payments and filter them here). Totals cover everything the filters
// match. Channel / method of older payments are worked out by the server.

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import useSWR from "swr";
import { ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import api from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Card as UiCard, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Encrypt } from "../../../Functions/Mics";
import { CHANNEL_LABELS, METHOD_LABELS } from "@/app/Components/InvoicePayments";
import RefundsDue from "@/app/Components/RefundsDue";

const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const ALL = "__all";
const fetcher = async (url) => {
  const r = await api.get(url);
  if (!r.ok) throw new Error(r.data?.error || r.error || "Could not load the payments");
  return r.data;
};

const STATUS_BADGE = {
  posted: <Badge variant="default">Posted</Badge>,
  pending: <Badge variant="secondary">Pending</Badge>,
  Reversed: <Badge variant="destructive">Reversed</Badge>,
};

export default function PaymentListPage({ bank, Customers }) {
  const params = useParams();
  const [page, setPage] = useState(1);
  const [f, setF] = useState({ status: "", customer: "", bank: "", channel: "", method: "", from: "", to: "" });
  const [q, setQ] = useState("");
  const [qLive, setQLive] = useState("");

  // the reference search waits for the typing to stop
  useEffect(() => {
    const t = setTimeout(() => setQ(qLive.trim()), 400);
    return () => clearTimeout(t);
  }, [qLive]);
  useEffect(() => setPage(1), [f, q]);

  const customers = useMemo(() => Customers || [], [Customers]);
  const banks = useMemo(() => bank || [], [bank]);
  const set = (k) => (v) => setF((prev) => ({ ...prev, [k]: v === ALL ? "" : v }));

  const url = useMemo(() => {
    if (f.from && f.to && f.to < f.from) return null;
    const p = new URLSearchParams({ page: String(page), limit: "25" });
    for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
    if (q) p.set("q", q);
    return `/api/payments/list?${p}`;
  }, [f, q, page]);
  const { data, error, isLoading, isValidating } = useSWR(url, fetcher, { keepPreviousData: true, revalidateOnFocus: true });

  const reset = () => {
    setF({ status: "", customer: "", bank: "", channel: "", method: "", from: "", to: "" });
    setQLive("");
  };

  return (
    <div className="space-y-6">
      <RefundsDue />
      {/* FILTERS */}
      <UiCard className="shadow-sm border">
        <CardContent className="p-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Filter label="Customer">
              <Select value={f.customer || ALL} onValueChange={set("customer")}>
                <SelectTrigger className="h-10"><SelectValue placeholder="All customers" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All customers</SelectItem>
                  {customers.map((c) => <SelectItem key={c._id} value={c._id}>{c.Username || c.customer_code}</SelectItem>)}
                </SelectContent>
              </Select>
            </Filter>
            <Filter label="Status">
              <Select value={f.status || ALL} onValueChange={set("status")}>
                <SelectTrigger className="h-10"><SelectValue placeholder="All statuses" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All statuses</SelectItem>
                  <SelectItem value="posted">Posted</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="Reversed">Reversed</SelectItem>
                </SelectContent>
              </Select>
            </Filter>
            <Filter label="Channel">
              <Select value={f.channel || ALL} onValueChange={set("channel")}>
                <SelectTrigger className="h-10"><SelectValue placeholder="All channels" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All channels</SelectItem>
                  {Object.entries(CHANNEL_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Filter>
            <Filter label="Method">
              <Select value={f.method || ALL} onValueChange={set("method")}>
                <SelectTrigger className="h-10"><SelectValue placeholder="All methods" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All methods</SelectItem>
                  {Object.entries(METHOD_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Filter>
            <Filter label="Account">
              <Select value={f.bank || ALL} onValueChange={set("bank")}>
                <SelectTrigger className="h-10"><SelectValue placeholder="All accounts" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All accounts</SelectItem>
                  {banks.map((a) => <SelectItem key={a._id} value={String(a._id)}>{a.NAME || a.bankCode}</SelectItem>)}
                </SelectContent>
              </Select>
            </Filter>
            <Filter label="From">
              <Input type="date" value={f.from} onChange={(e) => set("from")(e.target.value)} className="h-10" />
            </Filter>
            <Filter label="To">
              <Input type="date" value={f.to} onChange={(e) => set("to")(e.target.value)} className="h-10" />
            </Filter>
            <Filter label="Reference">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={qLive} onChange={(e) => setQLive(e.target.value)} placeholder="Search a reference" className="h-10 pl-9" />
              </div>
            </Filter>
          </div>
          {f.from && f.to && f.to < f.from && <p className="text-sm text-red-700">The end date is before the start date.</p>}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            {data ? (
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                <span><span className="text-muted-foreground">Payments:</span> <b>{data.totals.count.toLocaleString()}</b></span>
                <span><span className="text-muted-foreground">Posted:</span> <b>{naira(data.totals.posted)}</b></span>
                <span><span className="text-muted-foreground">Pending:</span> <b>{naira(data.totals.pending)}</b></span>
                <span><span className="text-muted-foreground">Reversed:</span> <b>{naira(data.totals.reversed)}</b></span>
                {isValidating && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Updating" />}
              </div>
            ) : <span />}
            <Button variant="outline" onClick={reset}>Reset filters</Button>
          </div>
        </CardContent>
      </UiCard>

      {/* TABLE */}
      <UiCard className="shadow-sm border">
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Recorded by</TableHead>
                <TableHead>Account</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {error && !data ? (
                <TableRow><TableCell colSpan={8} className="h-24 text-center text-red-700">{error.message}</TableCell></TableRow>
              ) : isLoading && !data ? (
                <TableRow><TableCell colSpan={8} className="h-24 text-center text-muted-foreground">Loading payments…</TableCell></TableRow>
              ) : data && data.rows.length > 0 ? (
                data.rows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link href={`/${params.auth}/V4/${params.Module}/${params.Module}/${Encrypt(p.id)}`} className="text-blue-500 break-all">
                        {String(p.reference || "").trim().toUpperCase() || "—"}
                      </Link>
                    </TableCell>
                    <TableCell className="font-medium whitespace-nowrap">{p.date || "—"}</TableCell>
                    <TableCell>{p.customer || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {CHANNEL_LABELS[p.channel] || p.channel}
                      {p.method && <span className="block text-xs text-muted-foreground">{METHOD_LABELS[p.method] || p.method}</span>}
                    </TableCell>
                    <TableCell>{p.by || "—"}</TableCell>
                    <TableCell>{p.bank || "—"}</TableCell>
                    <TableCell>{p.reversal ? <Badge variant="outline">Reversal</Badge> : STATUS_BADGE[p.status] || <Badge variant="outline">{p.status}</Badge>}</TableCell>
                    <TableCell className={`text-right font-bold tabular-nums ${p.amount < 0 ? "text-red-600" : ""}`}>{naira(p.amount)}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow><TableCell colSpan={8} className="h-24 text-center text-muted-foreground">No payments found</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </UiCard>

      {/* PAGES */}
      {data && data.pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(p - 1, 1))} className="gap-2">
            <ChevronLeft className="w-4 h-4" /> Prev
          </Button>
          <Badge variant="secondary">Page {data.page} of {data.pages}</Badge>
          <Button variant="outline" size="sm" disabled={page >= data.pages} onClick={() => setPage((p) => Math.min(p + 1, data.pages))} className="gap-2">
            Next <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

function Filter({ label, children }) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-semibold">{label}</Label>
      {children}
    </div>
  );
}
