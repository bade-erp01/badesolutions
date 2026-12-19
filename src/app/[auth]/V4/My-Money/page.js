"use client";

// "My money": what customers paid the business online through BADE, Paystack's charge, and what
// has reached its bank (backend lib/payments/badeMoney.js, read from Paystack each time).
//   GET /api/online-payments/bade/money?period=30d|month|last-month&fresh=1
//   GET /api/online-payments/bade/money/payouts/:id
// Administrators, accountants and the CFO.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowDownToLine, ChevronDown, ChevronRight, Clock, Landmark, Loader2, Receipt, RefreshCw, Wallet } from "lucide-react";
import api from "@/lib/api";
import { useUser } from "@/components/UserProvider";
import { useErpBase } from "@/lib/useErpBase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (d) => (d ? new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }) : "");
const PERIODS = [
  { key: "30d", label: "Last 30 days" },
  { key: "month", label: "This month" },
  { key: "last-month", label: "Last month" },
];
const PAYOUT_STATUS = { success: "Paid to your bank", pending: "On the way", processing: "On the way", failed: "Failed" };

function Tile({ icon: Icon, label, value, note }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="h-4 w-4" aria-hidden="true" />{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{value}</p>
      {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

function PaymentRow({ p }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-3 py-2.5 text-sm">
      <div className="min-w-0">
        <p className="font-medium">{p.for}{p.customer ? ` · ${p.customer}` : ""}</p>
        <p className="text-xs text-muted-foreground">{day(p.paidAt)} · <span className="font-mono">{p.reference}</span>{p.refunded ? " · refunded to the customer" : ""}</p>
      </div>
      <div className="text-right">
        <p className="tabular-nums">{naira(p.amount)}</p>
        <p className="text-xs text-muted-foreground tabular-nums">fee {naira(p.fee)} · you get {naira(p.share)}</p>
        {p.status && (
          <Badge variant={p.status === "paid-out" ? "default" : "secondary"} className="mt-1">{p.status === "paid-out" ? "Paid to your bank" : "On the way"}</Badge>
        )}
      </div>
    </li>
  );
}

function Payout({ p }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const toggle = async () => {
    setOpen((o) => !o);
    if (list || open) return;
    const r = await api.get(`/api/online-payments/bade/money/payouts/${p.id}`);
    if (r.ok) setList(r.data?.payments || []);
    else setError(r.data?.error || r.error || "Could not load this payout");
  };
  return (
    <li>
      <button type="button" onClick={toggle} aria-expanded={open} className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-3 text-left text-sm hover:bg-muted/50">
        <span className="flex items-center gap-2">
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          <span>
            <span className="font-medium">{day(p.date)}</span>
            <span className="block text-xs text-muted-foreground">{p.payments} payment{p.payments === 1 ? "" : "s"}</span>
          </span>
        </span>
        <span className="flex items-center gap-3">
          <Badge variant={p.status === "success" ? "default" : p.status === "failed" ? "destructive" : "secondary"}>{PAYOUT_STATUS[p.status] || p.status}</Badge>
          <span className="font-semibold tabular-nums">{naira(p.amount)}</span>
        </span>
      </button>
      {open && (
        <div className="border-t bg-muted/20">
          {error ? <p className="px-3 py-2 text-sm text-destructive">{error}</p> : !list ? (
            <p className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</p>
          ) : (
            <ul className="divide-y">{list.map((x) => <PaymentRow key={x.reference} p={x} />)}</ul>
          )}
        </div>
      )}
    </li>
  );
}

export default function MyMoneyPage() {
  const { user: session } = useUser() || {};
  const base = useErpBase();
  const u = session?.user;
  const allowed = Boolean(u && (u.isAdmin || u.isAccountant || u.isCFO));
  const [period, setPeriod] = useState("30d");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(50);

  const load = useCallback(async (fresh = false) => {
    setBusy(true);
    setError("");
    const r = await api.get(`/api/online-payments/bade/money?period=${period}${fresh ? "&fresh=1" : ""}`);
    setBusy(false);
    if (!r.ok) return setError(r.data?.error || r.error || "Could not load your money");
    setData(r.data);
    setShown(50);
  }, [period]);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  if (!allowed) return <p className="p-6 text-sm text-muted-foreground">Only administrators and accountants can see this page.</p>;

  const t = data?.totals;
  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">My money</h1>
          <p className="text-sm text-muted-foreground">What customers paid you online, and what Paystack has sent to your bank.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border p-0.5" role="group" aria-label="Period">
            {PERIODS.map((p) => (
              <button key={p.key} type="button" aria-pressed={period === p.key} onClick={() => setPeriod(p.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${period === p.key ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}>
                {p.label}
              </button>
            ))}
          </div>
          <Button type="button" size="icon" variant="outline" onClick={() => load(true)} disabled={busy} aria-label="Refresh"><RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} /></Button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {!data && !error && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Asking Paystack…</p>}

      {data && !data.setUp && (
        <Card>
          <CardContent className="space-y-3 p-5 text-sm">
            {data.ownAccount ? (
              <p>Your payments go to your own Paystack account. See them in your Paystack dashboard.</p>
            ) : data.settingUp ? (
              <p>We&apos;re setting up the bank account you gave at sign-up. Check back in a few minutes.</p>
            ) : (
              <>
                <p>Add your bank account to take online payments. Customers pay by card or transfer, and the money goes to your bank, usually the next working day.</p>
                {u.isAdmin ? <Button asChild size="sm"><Link href={`${base}/Settings?tab=payments`}>Add bank account</Link></Button> : <p className="text-muted-foreground">Ask an administrator to add it in Settings → Online payments.</p>}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {data?.setUp && (
        <>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Landmark className="h-4 w-4" aria-hidden="true" />
            Paid into {data.bank.accountName} · {data.bank.name} {data.bank.accountNumber}
            {!data.on && <Badge variant="secondary">Online payments are off</Badge>}
          </p>

          {data.debts?.length > 0 && (
            <p className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>You owe BADE {naira(data.debts.reduce((s, d) => s + d.amount, 0))} for refunds or chargebacks. <Link className="underline" href={`${base}/Settings?tab=payments`}>Pay it in Settings → Online payments</Link>.</span>
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile icon={Receipt} label="Customers paid" value={naira(t.collected)} note={`${t.payments} payment${t.payments === 1 ? "" : "s"}`} />
            <Tile icon={Wallet} label="Paystack fees" value={naira(t.fees)} note={`You get ${naira(t.net)}`} />
            <Tile icon={ArrowDownToLine} label="Paid to your bank" value={t.paidOut === null ? "—" : naira(t.paidOut)} />
            <Tile icon={Clock} label="On the way" value={t.onTheWay === null ? "—" : naira(t.onTheWay)} note="Usually the next working day" />
          </div>

          {!data.payoutsKnown && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Paystack didn&apos;t tell us which payments it has sent to your bank yet. Your bank statement shows what has arrived.</p>
          )}
          {data.partial && <p className="text-xs text-muted-foreground">You had more than 2,000 payments in this period: only the latest 2,000 are counted. Choose a shorter period to see them all.</p>}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payouts to your bank</CardTitle>
              <CardDescription>Each payout can include payments from earlier days. Open one to see them.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {!data.payouts.length ? (
                <p className="px-6 pb-6 text-sm text-muted-foreground">{data.payoutsKnown ? "No payouts in this period." : "Not available right now."}</p>
              ) : (
                <ul className="divide-y border-t">{data.payouts.map((p) => <Payout key={p.id} p={p} />)}</ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payments</CardTitle>
              <CardDescription>Updated {new Date(data.updatedAt).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })}</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {!data.payments.length ? (
                <p className="px-6 pb-6 text-sm text-muted-foreground">No online payments in this period.</p>
              ) : (
                <>
                  <ul className="divide-y border-t">{data.payments.slice(0, shown).map((p) => <PaymentRow key={p.reference} p={p} />)}</ul>
                  {shown < data.payments.length && (
                    <div className="border-t p-3 text-center"><Button type="button" variant="ghost" size="sm" onClick={() => setShown((n) => n + 50)}>Show more ({data.payments.length - shown} left)</Button></div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
