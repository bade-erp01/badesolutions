"use client";

// The new business dashboard (backend lib/dashboard.js, GET /api/dashboard/summary): one summary
// worked out on the server for a period and a branch. The classic one (MainDash.js) stays; users
// switch in DashboardVersion.js.
// Charts follow the dataviz reference palette: series slots 1-2 (validated light and dark),
// one unit per chart, legend + table view; statuses always with an icon and a word.

import { useMemo, useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { useErpBase } from "@/lib/useErpBase";
import { useTheme } from "next-themes";
import {
  AlertTriangle, ArrowDownRight, ArrowUpRight, Banknote, Boxes, ClipboardList, CreditCard,
  Loader2, Minus, ReceiptText, RefreshCw, RotateCcw, Wallet,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { pricelistSetter } from "../../../Functions/Functions";
import SalesTeamMap from "@/app/Components/SalesTeamMap";
import Fold from "@/components/erp/Fold";
import { businessCurrency } from "@/lib/currency";

const PALETTE = {
  light: { s1: "#257de0", s2: "#f47230", ink2: "#666666", grid: "#e7e7e7", axis: "#c2c2c2", surface: "#ffffff", ink: "#191919" },
  dark: { s1: "#338ced", s2: "#e76624", ink2: "#9c9c9c", grid: "#303030", axis: "#474747", surface: "#191919", ink: "#efefef" },
};
const PERIODS = [
  { key: "today", label: "Today" },
  { key: "week", label: "Last 7 days" },
  { key: "month", label: "This month" },
  { key: "custom", label: "Custom" },
];
const PREV = { today: "yesterday", week: "the 7 days before", month: "the same days before", custom: "the period before" };

const fetcher = async (url) => {
  const r = await api.get(url);
  if (!r.ok) throw new Error(r.data?.error || r.error || "Could not load the dashboard");
  return r.data;
};

export function money(symbol, n, { short = false } = {}) {
  const v = Number(n) || 0;
  if (short) {
    const a = Math.abs(v);
    if (a >= 1e9) return `${symbol}${(v / 1e9).toFixed(2)}B`;
    if (a >= 1e6) return `${symbol}${(v / 1e6).toFixed(2)}M`;
    if (a >= 1e4) return `${symbol}${(v / 1e3).toFixed(1)}K`;
  }
  return `${symbol}${v.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
}

// ── pieces ──
export function Delta({ change, goodWhenUp = true, prevLabel }) {
  if (change === null || change === undefined) return <span className="text-xs text-muted-foreground">Nothing to compare with {prevLabel}</span>;
  const up = change > 0;
  const flat = change === 0;
  const good = flat ? null : up === goodWhenUp;
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${good === null ? "text-muted-foreground" : good ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {flat ? "No change" : `${up ? "Up" : "Down"} ${Math.abs(change)}%`} vs {prevLabel}
    </span>
  );
}

export function Kpi({ title, icon: Icon, value, symbol, sub, children }) {
  return (
    <Card className="v5:max-md:py-0 v5:max-md:shadow-none">
      <CardContent className="space-y-1.5 p-4 v5:max-md:space-y-1 v5:max-md:p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{title}</p>
          <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        </div>
        <p className="text-2xl font-semibold v5:max-md:text-xl" title={money(symbol, value)}>{money(symbol, value, { short: true })}</p>
        {children}
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

function AttentionItem({ href, icon: Icon, count, label, detail }) {
  if (!count) return null;
  return (
    <Link href={href} className="flex items-center gap-3 rounded-lg border p-3 transition hover:bg-muted/50">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{count} {label}</span>
        {detail && <span className="block truncate text-xs text-muted-foreground">{detail}</span>}
      </span>
    </Link>
  );
}

function ChartTip({ active, payload, label, symbol, c, labelOf }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border px-2.5 py-1.5 text-xs shadow-sm" style={{ background: c.surface, color: c.ink }}>
      <p className="mb-1" style={{ color: c.ink2 }}>{labelOf ? labelOf(label) : label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-sm" style={{ background: p.color }} />
          {p.name}: <b>{money(symbol, p.value)}</b>
        </p>
      ))}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-label="Loading the dashboard">
      <div className="h-9 w-full rounded-md bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 rounded-xl bg-muted" />)}</div>
      <div className="h-20 rounded-xl bg-muted" />
      <div className="grid gap-4 lg:grid-cols-3"><div className="h-72 rounded-xl bg-muted lg:col-span-2" /><div className="h-72 rounded-xl bg-muted" /></div>
    </div>
  );
}

// ── the dashboard ──
export default function NewDash({ userData }) {
  const base = useErpBase();
  const { resolvedTheme } = useTheme();
  const c = PALETTE[resolvedTheme === "dark" ? "dark" : "light"];
  const symbol = businessCurrency(userData?.business).Symbol;
  const [period, setPeriod] = useState("today");
  const [custom, setCustom] = useState({ from: "", to: "" });
  const [warehouse, setWarehouse] = useState("");
  const [table, setTable] = useState(false);

  const query = useMemo(() => {
    if (period === "custom" && !(custom.from && custom.to)) return null; // wait for both dates
    const q = new URLSearchParams({ period, ...(period === "custom" ? custom : {}), ...(warehouse ? { warehouse } : {}) });
    return `/api/dashboard/summary?${q}`;
  }, [period, custom, warehouse]);
  // refreshes every minute while the tab is visible, and when the user comes back to it
  const { data, error, isLoading, isValidating, mutate } = useSWR(query, fetcher, { refreshInterval: 60000, revalidateOnFocus: true, keepPreviousData: true });

  const prevLabel = PREV[period];
  const link = (path) => `${base}/${path}`;
  const bucketLabel = (b) => (data?.range?.bucket === "month"
    ? new Date(`${b}-01T12:00:00Z`).toLocaleDateString("en-NG", { month: "short", year: "numeric" })
    : new Date(`${b}T12:00:00Z`).toLocaleDateString("en-NG", { day: "numeric", month: "short" }));
  const priceLists = useMemo(() => (data?.byPriceList || []).map((p) => ({ ...p, name: pricelistSetter(p.priceList, userData?.business) || p.priceList })), [data, userData]);
  const a = data?.attention;
  const attentionCount = a ? a.paymentsToConfirm.count + a.expensesToApprove.count + a.lowStock.count + a.requisitions.count + a.returnsInProgress.count : 0;
  const axis = { stroke: c.axis, tick: { fill: c.ink2, fontSize: 11 }, tickLine: false };

  return (
    // V5 on phones: filters, then what needs attention, then the figures; the map last
    <div className="space-y-6 v5:max-md:flex v5:max-md:flex-col v5:max-md:gap-4 v5:max-md:space-y-0">
      {/* filters */}
      <div className="flex flex-wrap items-center gap-2 v5:max-md:-order-2">
        <div className="inline-flex rounded-lg border p-0.5 v5:max-md:flex v5:max-md:w-full" role="group" aria-label="Period">
          {PERIODS.map((p) => (
            <button key={p.key} type="button" onClick={() => setPeriod(p.key)} aria-pressed={period === p.key}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition v5:max-md:min-h-11 v5:max-md:flex-1 v5:max-md:px-1 ${period === p.key ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}>
              {p.label}
            </button>
          ))}
        </div>
        {period === "custom" && (
          <div className="flex items-center gap-1 text-xs v5:max-md:w-full">
            <input type="date" value={custom.from} max={custom.to || undefined} onChange={(e) => setCustom((x) => ({ ...x, from: e.target.value }))} className="rounded-md border bg-background px-2 py-1 v5:max-md:min-h-11 v5:max-md:min-w-0 v5:max-md:flex-1" aria-label="From" />
            <span className="text-muted-foreground">to</span>
            <input type="date" value={custom.to} min={custom.from || undefined} onChange={(e) => setCustom((x) => ({ ...x, to: e.target.value }))} className="rounded-md border bg-background px-2 py-1 v5:max-md:min-h-11 v5:max-md:min-w-0 v5:max-md:flex-1" aria-label="To" />
          </div>
        )}
        <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} className="rounded-md border bg-background px-2 py-1.5 text-xs v5:max-md:min-h-11 v5:max-md:min-w-0 v5:max-md:flex-1" aria-label="Branch">
          <option value="">All branches</option>
          {(data?.warehouses || []).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          {data && `Updated ${new Date(data.generatedAt).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })}`}
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => mutate()} aria-label="Refresh">
            <RefreshCw className={`h-3.5 w-3.5 ${isValidating ? "animate-spin" : ""}`} />
          </Button>
        </span>
      </div>

      {period === "custom" && !query && <p className="text-sm text-muted-foreground">Choose a start and an end date.</p>}
      {error && !data && <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{error.message}</p>}
      {isLoading && !data && query && <Skeleton />}

      {data && (
        <>
          {warehouse && <p className="text-xs text-muted-foreground">Branch filter: sales and invoices are for this branch; cash, expenses and debts are for the whole business.</p>}

          {/* KPIs: all for the same period, each against the previous one */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 v5:max-md:grid-cols-2 v5:max-md:gap-2">
            <Kpi title="Sales" icon={ReceiptText} value={data.kpis.sales.value} symbol={symbol} sub={`${data.kpis.sales.count} invoice(s)`}>
              <Delta change={data.kpis.sales.change} prevLabel={prevLabel} />
            </Kpi>
            <Kpi title="Cash received" icon={Banknote} value={data.kpis.cash.value} symbol={symbol} sub="Posted customer payments">
              <Delta change={data.kpis.cash.change} prevLabel={prevLabel} />
            </Kpi>
            <Kpi title="Expenses" icon={Wallet} value={data.kpis.expenses.value} symbol={symbol} sub={`Purchases received: ${money(symbol, data.kpis.purchases.value, { short: true })}`}>
              <Delta change={data.kpis.expenses.change} goodWhenUp={false} prevLabel={prevLabel} />
            </Kpi>
            <Kpi title="Owed to you" icon={CreditCard} value={data.kpis.owed.value} symbol={symbol} sub={`${data.kpis.owed.customers} customer(s) with a balance · now`} />
          </section>

          {/* needs attention: things someone has to act on */}
          <Card className="v5:max-md:-order-1 v5:max-md:gap-2 v5:max-md:py-4">
            <CardHeader className="pb-3 v5:max-md:px-4 v5:max-md:pb-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" /> Needs attention
              </CardTitle>
            </CardHeader>
            <CardContent className="v5:max-md:px-4">
              {attentionCount === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing waiting. Payments, approvals, stock and returns are all up to date.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  <AttentionItem href={link("payment/payment")} icon={Banknote} count={a.paymentsToConfirm.count} label="payment(s) to confirm"
                    detail={`${money(symbol, a.paymentsToConfirm.amount)}${a.paymentsToConfirm.online ? ` · ${a.paymentsToConfirm.online} paid online` : ""}`} />
                  <AttentionItem href={link("expense/expense")} icon={Wallet} count={a.expensesToApprove.count} label="expense(s) to approve" detail={money(symbol, a.expensesToApprove.amount)} />
                  <AttentionItem href={link("store/store")} icon={Boxes} count={a.lowStock.count} label="item(s) low on stock" detail={a.lowStock.out ? `${a.lowStock.out} out of stock` : "Running low"} />
                  <AttentionItem href={link("Sales/Sales")} icon={ClipboardList} count={a.requisitions.count} label="requisition(s) to invoice" detail="From the sales reps" />
                  <AttentionItem href={link("Sales/Sales")} icon={RotateCcw} count={a.returnsInProgress.count} label="return(s) in progress" detail="Recalled or locked invoices" />
                </div>
              )}
            </CardContent>
          </Card>

          {/* where the sales reps are now: only for businesses with Sales Portal users (the card
              hides itself when there are none) */}
          <SalesTeamMap className="v5:max-md:order-last" />

          {/* sales vs cash (one unit: money) + sales by price list */}
          <Fold title="Sales charts" summary="Sales and cash received, sales by price list">
          <section className="grid gap-4 lg:grid-cols-3 v5:max-md:[&>[data-slot=card]]:gap-3 v5:max-md:[&>[data-slot=card]]:py-4 v5:max-md:[&_[data-slot=card-content]]:px-4 v5:max-md:[&_[data-slot=card-header]]:px-4">
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-2">
                <div>
                  <CardTitle className="text-base">Sales and cash received</CardTitle>
                  <CardDescription>By {data.range.bucket === "month" ? "month" : "day"}, {data.range.from === data.range.to ? data.range.from : `${data.range.from} to ${data.range.to}`}</CardDescription>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setTable((v) => !v)}>{table ? "Show chart" : "Show as table"}</Button>
              </CardHeader>
              <CardContent>
                {table ? (
                  <div className="max-h-72 overflow-y-auto">
                    <table className="w-full text-xs tabular-nums">
                      <thead><tr className="text-left text-muted-foreground"><th className="py-1">{data.range.bucket === "month" ? "Month" : "Day"}</th><th className="py-1 text-right">Sales</th><th className="py-1 text-right">Cash received</th></tr></thead>
                      <tbody>{data.series.map((s) => <tr key={s.bucket} className="border-t"><td className="py-1">{bucketLabel(s.bucket)}</td><td className="py-1 text-right">{money(symbol, s.sales)}</td><td className="py-1 text-right">{money(symbol, s.cash)}</td></tr>)}</tbody>
                    </table>
                  </div>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      {data.series.length <= 31 ? (
                        <BarChart data={data.series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2}>
                          <CartesianGrid stroke={c.grid} vertical={false} />
                          <XAxis dataKey="bucket" tickFormatter={bucketLabel} {...axis} minTickGap={12} />
                          <YAxis {...axis} width={56} tickFormatter={(v) => money(symbol, v, { short: true })} />
                          <Tooltip content={<ChartTip symbol={symbol} c={c} labelOf={bucketLabel} />} cursor={{ fill: c.grid, opacity: 0.4 }} />
                          <Legend wrapperStyle={{ fontSize: 12, color: c.ink2 }} />
                          <Bar dataKey="sales" name="Sales" fill={c.s1} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                          <Bar dataKey="cash" name="Cash received" fill={c.s2} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                        </BarChart>
                      ) : (
                        <LineChart data={data.series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                          <CartesianGrid stroke={c.grid} vertical={false} />
                          <XAxis dataKey="bucket" tickFormatter={bucketLabel} {...axis} minTickGap={16} />
                          <YAxis {...axis} width={56} tickFormatter={(v) => money(symbol, v, { short: true })} />
                          <Tooltip content={<ChartTip symbol={symbol} c={c} labelOf={bucketLabel} />} cursor={{ stroke: c.axis }} />
                          <Legend wrapperStyle={{ fontSize: 12, color: c.ink2 }} />
                          <Line dataKey="sales" name="Sales" stroke={c.s1} strokeWidth={2} dot={false} isAnimationActive={false} />
                          <Line dataKey="cash" name="Cash received" stroke={c.s2} strokeWidth={2} dot={false} isAnimationActive={false} />
                        </LineChart>
                      )}
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Sales by price list</CardTitle>
                <CardDescription>Largest first</CardDescription>
              </CardHeader>
              <CardContent>
                {priceLists.length === 0 ? <p className="text-sm text-muted-foreground">No sales in this period.</p> : (
                  <div style={{ height: Math.max(120, priceLists.length * 36) }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={priceLists} layout="vertical" margin={{ top: 0, right: 56, bottom: 0, left: 0 }}>
                        <XAxis type="number" hide />
                        <YAxis type="category" dataKey="name" width={96} {...axis} axisLine={false} />
                        <Tooltip content={<ChartTip symbol={symbol} c={c} />} cursor={{ fill: c.grid, opacity: 0.4 }} />
                        <Bar dataKey="total" name="Sales" fill={c.s1} radius={[0, 4, 4, 0]} barSize={18} isAnimationActive={false}
                          label={{ position: "right", fill: c.ink2, fontSize: 11, formatter: (v) => money(symbol, v, { short: true }) }} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
          </Fold>

          {/* lists */}
          <Fold title="Invoices, debtors and targets" summary="Latest invoices, top debtors, sales team targets">
          <section className="grid gap-4 lg:grid-cols-3 v5:max-md:[&>[data-slot=card]]:gap-3 v5:max-md:[&>[data-slot=card]]:py-4 v5:max-md:[&_[data-slot=card-content]]:px-4 v5:max-md:[&_[data-slot=card-header]]:px-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2 v5:max-md:px-4 v5:max-md:pb-0">
                <CardTitle className="text-base">Latest invoices</CardTitle>
                <Link href={link("Sales/Sales")} className="text-xs text-primary hover:underline v5:max-md:inline-flex v5:max-md:min-h-11 v5:max-md:items-center v5:max-md:text-sm">View all</Link>
              </CardHeader>
              <CardContent className="divide-y v5:max-md:px-4">
                {data.latestInvoices.length === 0 && <p className="py-2 text-sm text-muted-foreground">No invoices in this period.</p>}
                {data.latestInvoices.map((i) => (
                  <Link key={i.id} href={link(`Sales/Sales/${i.id}`)} className="flex items-center justify-between gap-2 py-2 text-sm hover:bg-muted/40 v5:max-md:min-h-11 v5:max-md:py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{i.customer || "—"}</span>
                      <span className="block text-xs text-muted-foreground">{i.ref} · {i.by}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-medium tabular-nums">{money(symbol, i.total)}</span>
                      <Badge variant="secondary" className="text-[10px]">{i.paid >= i.total && i.total > 0 ? "Paid" : i.status}</Badge>
                    </span>
                  </Link>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2 v5:max-md:px-4 v5:max-md:pb-0">
                <CardTitle className="text-base">Top debtors</CardTitle>
                <span className="text-xs text-muted-foreground">Now</span>
              </CardHeader>
              <CardContent className="divide-y v5:max-md:px-4">
                {data.topDebtors.length === 0 && <p className="py-2 text-sm text-muted-foreground">No customer owes anything.</p>}
                {data.topDebtors.map((d) => (
                  <Link key={d.id} href={link(`crm/crm/${d.id}`)} className="flex items-center justify-between gap-2 py-2 text-sm hover:bg-muted/40 v5:max-md:min-h-11 v5:max-md:py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{d.name}</span>
                      <span className="block text-xs text-muted-foreground">{d.lastPaid ? `Last paid ${d.lastPaid}` : "No payment recorded"}</span>
                    </span>
                    <span className="shrink-0 font-medium tabular-nums">{money(symbol, d.owes)}</span>
                  </Link>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Sales team targets</CardTitle>
                <CardDescription>Each person&apos;s current target period</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.targets.length === 0 && <p className="text-sm text-muted-foreground">No sales targets set.</p>}
                {data.targets.slice(0, 8).map((t, idx) => {
                  const pct = Math.min(Math.max(t.percentage, 0), 100);
                  return (
                    <div key={`${t.firstName}-${idx}`} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium">{[t.firstName, t.lastName].filter(Boolean).join(" ")}</span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">{money(symbol, t.totalSales, { short: true })} / {money(symbol, t.salesTarget, { short: true })} · <b className="text-foreground">{t.percentage.toFixed(0)}%</b></span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: c.s1 }} />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </section>
          </Fold>
        </>
      )}
      {isLoading && data && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Updating…</p>}
    </div>
  );
}
