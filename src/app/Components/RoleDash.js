"use client";

// The dashboard for everyone without the C-level dashboard (backend lib/dashboard.js
// GET /api/dashboard/me): sections by role, plus everyone's own tasks.
//   sales     my sales vs the previous period, my target, drafts / requisitions waiting, my latest
//             invoices, my customers who owe
//   accounts  cash received, payments to confirm (oldest first), expenses to approve, bank balances
//   stores    low stock (worst first), goods received
// Administrators see all three. Same look as the new business dashboard (NewDash.js).

import { useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { useErpBase } from "@/lib/useErpBase";
import { AlertTriangle, Banknote, Boxes, CheckCircle2, ClipboardList, CreditCard, Landmark, PackageCheck, ReceiptText, RefreshCw, Target, Wallet, XCircle } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Delta, Kpi, money } from "@/app/Components/NewDash";
import SalesTeamMap from "@/app/Components/SalesTeamMap";
import { businessCurrency } from "@/lib/currency";

const PERIODS = [{ key: "today", label: "Today" }, { key: "week", label: "Last 7 days" }, { key: "month", label: "This month" }];
const PREV = { today: "yesterday", week: "the 7 days before", month: "the same days before" };
const LEVEL = {
  out: { label: "Out of stock", Icon: XCircle, cls: "text-red-700 dark:text-red-400" },
  critical: { label: "Critical", Icon: AlertTriangle, cls: "text-orange-700 dark:text-orange-400" },
  low: { label: "Low", Icon: AlertTriangle, cls: "text-amber-700 dark:text-amber-400" },
};
const fetcher = async (url) => {
  const r = await api.get(url);
  if (!r.ok) throw new Error(r.data?.error || r.error || "Could not load your dashboard");
  return r.data;
};

function Section({ title, description, children }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function ListCard({ title, action, empty, items, children }) {
  return (
    <Card className="v5:max-md:gap-2 v5:max-md:py-4">
      <CardHeader className="flex flex-row items-center justify-between pb-2 v5:max-md:px-4 v5:max-md:pb-0">
        <CardTitle className="text-base">{title}</CardTitle>
        {action}
      </CardHeader>
      <CardContent className="divide-y v5:max-md:px-4">
        {!items?.length ? <p className="py-2 text-sm text-muted-foreground">{empty}</p> : children}
      </CardContent>
    </Card>
  );
}

export default function RoleDash({ userData }) {
  const base = useErpBase();
  const symbol = businessCurrency(userData?.business).Symbol;
  const [period, setPeriod] = useState("today");
  const { data, error, isValidating, mutate } = useSWR(`/api/dashboard/me?period=${period}`, fetcher, { refreshInterval: 60000, revalidateOnFocus: true, keepPreviousData: true });
  const link = (path) => `${base}/${path}`;
  const prevLabel = PREV[period];
  const s = data?.sales;
  const a = data?.accounts;
  const st = data?.stores;

  return (
    <div className="space-y-8 v5:max-md:flex v5:max-md:flex-col v5:max-md:gap-6 v5:max-md:space-y-0">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border p-0.5 v5:max-md:flex v5:max-md:w-full" role="group" aria-label="Period">
          {PERIODS.map((p) => (
            <button key={p.key} type="button" onClick={() => setPeriod(p.key)} aria-pressed={period === p.key}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition v5:max-md:min-h-11 v5:max-md:flex-1 v5:max-md:px-1 ${period === p.key ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}>
              {p.label}
            </button>
          ))}
        </div>
        <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          {data && `Updated ${new Date(data.generatedAt).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })}`}
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => mutate()} aria-label="Refresh">
            <RefreshCw className={`h-3.5 w-3.5 ${isValidating ? "animate-spin" : ""}`} />
          </Button>
        </span>
      </div>

      {/* administrators: where the sales reps are now (only for businesses with Sales Portal users) */}
      {/* a niche business without CRM (HR only, for example) has no sales team to map */}
      {userData?.user?.isAdmin === true &&
        (userData?.business?.subscriptionplan !== "Niche" || (userData?.business?.modules || []).some((m) => String(m?.url).toLowerCase() === "crm")) && (
          <SalesTeamMap className="v5:max-md:order-last" />
        )}

      {error && !data && <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{error.message}</p>}
      {!data && !error && (
        <div className="grid animate-pulse gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Loading your dashboard">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-28 rounded-xl bg-muted" />)}
        </div>
      )}

      {data && (
        <>
          {/* sales */}
          {s && (
            <Section title="My sales" description="Invoices where you are the sales person.">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 v5:max-md:grid-cols-2 v5:max-md:gap-2">
                <Kpi title="My sales" icon={ReceiptText} value={s.sales.value} symbol={symbol} sub={`${s.sales.count} invoice(s)`}>
                  <Delta change={s.sales.change} prevLabel={prevLabel} />
                </Kpi>
                <Card className="v5:max-md:py-0 v5:max-md:shadow-none">
                  <CardContent className="space-y-2 p-4 v5:max-md:p-3">
                    <div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">My target</p><Target className="h-4 w-4 text-muted-foreground" aria-hidden="true" /></div>
                    {s.target ? (
                      <>
                        <p className="text-2xl font-semibold v5:max-md:text-xl">{s.target.percentage.toFixed(0)}%</p>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(Math.min(s.target.percentage, 100))} aria-valuemin={0} aria-valuemax={100}>
                          <div className="h-full rounded-full bg-[#257de0] dark:bg-[#338ced]" style={{ width: `${Math.min(Math.max(s.target.percentage, 0), 100)}%` }} />
                        </div>
                        <p className="text-xs text-muted-foreground">{money(symbol, s.target.totalSales, { short: true })} of {money(symbol, s.target.salesTarget, { short: true })} · {s.target.start} to {s.target.end}</p>
                      </>
                    ) : <p className="text-sm text-muted-foreground">No target set for you.</p>}
                  </CardContent>
                </Card>
                <Kpi title="My customers owe" icon={CreditCard} value={s.customersOwing.total} symbol={symbol} sub={`${s.customersOwing.count} customer(s) · now`} />
                <Card className="v5:max-md:py-0 v5:max-md:shadow-none">
                  <CardContent className="space-y-1.5 p-4 v5:max-md:p-3">
                    <div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">Waiting</p><ClipboardList className="h-4 w-4 text-muted-foreground" aria-hidden="true" /></div>
                    <p className="text-2xl font-semibold v5:max-md:text-xl">{s.waiting.drafts + s.waiting.requisitions}</p>
                    <p className="text-xs text-muted-foreground">{s.waiting.drafts} draft(s), {s.waiting.requisitions} requisition(s)</p>
                    {s.waiting.drafts > 0 && <Link href={link("Sales/Sales/Draft")} className="text-xs text-primary hover:underline v5:max-md:inline-flex v5:max-md:min-h-11 v5:max-md:items-center v5:max-md:text-sm">Open drafts</Link>}
                  </CardContent>
                </Card>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <ListCard title="My latest invoices" items={s.latestInvoices} empty="No invoices in this period." action={<Link href={link("Sales/Sales")} className="text-xs text-primary hover:underline v5:max-md:inline-flex v5:max-md:min-h-11 v5:max-md:items-center v5:max-md:text-sm">View all</Link>}>
                  {s.latestInvoices.map((i) => (
                    <Link key={i.id} href={link(`Sales/Sales/${i.id}`)} className="flex items-center justify-between gap-2 py-2 text-sm hover:bg-muted/40 v5:max-md:min-h-11 v5:max-md:py-2.5">
                      <span className="min-w-0"><span className="block truncate font-medium">{i.customer || "—"}</span><span className="block text-xs text-muted-foreground">{i.ref} · {i.date}</span></span>
                      <span className="shrink-0 text-right"><span className="block font-medium tabular-nums">{money(symbol, i.total)}</span><Badge variant="secondary" className="text-[10px]">{i.paid >= i.total && i.total > 0 ? "Paid" : i.status}</Badge></span>
                    </Link>
                  ))}
                </ListCard>
                <ListCard title="My customers who owe" items={s.customersOwing.top} empty="None of your customers owes anything.">
                  {s.customersOwing.top.map((c) => (
                    <Link key={c.id} href={link(`crm/crm/${c.id}`)} className="flex items-center justify-between gap-2 py-2 text-sm hover:bg-muted/40 v5:max-md:min-h-11 v5:max-md:py-2.5">
                      <span className="min-w-0"><span className="block truncate font-medium">{c.name}</span><span className="block text-xs text-muted-foreground">{c.lastPaid ? `Last paid ${c.lastPaid}` : "No payment recorded"}</span></span>
                      <span className="shrink-0 font-medium tabular-nums">{money(symbol, c.owes)}</span>
                    </Link>
                  ))}
                </ListCard>
              </div>
            </Section>
          )}

          {/* accounts */}
          {a && (
            <Section title="Accounts" description="Money in, and what is waiting for you.">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 v5:max-md:grid-cols-2 v5:max-md:gap-2">
                <Kpi title="Cash received" icon={Banknote} value={a.cash.value} symbol={symbol} sub="Posted customer payments"><Delta change={a.cash.change} prevLabel={prevLabel} /></Kpi>
                <Kpi title="Payments to confirm" icon={AlertTriangle} value={a.paymentsToConfirm.amount} symbol={symbol} sub={`${a.paymentsToConfirm.count} payment(s)${a.paymentsToConfirm.online ? `, ${a.paymentsToConfirm.online} paid online` : ""}`} />
                {a.expensesToApprove
                  ? <Kpi title="Expenses to approve" icon={Wallet} value={a.expensesToApprove.amount} symbol={symbol} sub={`${a.expensesToApprove.count} expense(s)`} />
                  : <Kpi title="Owed by customers" icon={CreditCard} value={a.owed.value} symbol={symbol} sub={`${a.owed.customers} customer(s) · now`} />}
                <Kpi title="In the bank" icon={Landmark} value={a.banks.reduce((t, b) => t + b.balance, 0)} symbol={symbol} sub={`${a.banks.length} account(s)`} />
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <ListCard title="Payments to confirm (oldest first)" items={a.paymentsToConfirm.oldest} empty="Nothing to confirm." action={<Link href={link("payment/payment")} className="text-xs text-primary hover:underline v5:max-md:inline-flex v5:max-md:min-h-11 v5:max-md:items-center v5:max-md:text-sm">All payments</Link>}>
                  {a.paymentsToConfirm.oldest.map((p) => (
                    <Link key={p.id} href={link(`payment/payment/${p.id}?Module=payment`)} className="flex items-center justify-between gap-2 py-2 text-sm hover:bg-muted/40 v5:max-md:min-h-11 v5:max-md:py-2.5">
                      <span className="min-w-0"><span className="block truncate font-medium">{p.customer || "—"}</span><span className="block text-xs text-muted-foreground">{p.date} · {p.online ? "Paid online (Paystack)" : p.ref}</span></span>
                      <span className="shrink-0 font-medium tabular-nums">{money(symbol, p.amount)}</span>
                    </Link>
                  ))}
                </ListCard>
                <ListCard title="Bank balances" items={a.banks} empty="No bank accounts.">
                  {a.banks.map((b) => (
                    <div key={b.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                      <span className="min-w-0"><span className="block truncate font-medium">{b.name}</span>{b.bank && <span className="block text-xs text-muted-foreground">{b.bank}</span>}</span>
                      <span className="shrink-0 font-medium tabular-nums">{money(symbol, b.balance)}</span>
                    </div>
                  ))}
                </ListCard>
              </div>
            </Section>
          )}

          {/* stores */}
          {st && (
            <Section title="Stores" description="Stock that needs reordering, from the hourly stock check.">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 v5:max-md:grid-cols-2 v5:max-md:gap-2">
                <Kpi title="Low on stock" icon={Boxes} value={st.lowStock.count} symbol="" sub={`${st.lowStock.out} out, ${st.lowStock.critical} critical`} />
                <Kpi title="Goods received" icon={PackageCheck} value={st.goodsReceived.value} symbol={symbol} sub={`${st.goodsReceived.count} purchase order(s) in this period`} />
              </div>
              <ListCard title="Lowest stock" items={st.lowStock.items} empty="Nothing is running low." action={<Link href={link("store/store")} className="text-xs text-primary hover:underline v5:max-md:inline-flex v5:max-md:min-h-11 v5:max-md:items-center v5:max-md:text-sm">Stores</Link>}>
                {st.lowStock.items.map((i) => {
                  const lv = LEVEL[i.level] || LEVEL.low;
                  return (
                    <div key={i.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                      <span className="min-w-0"><span className="block truncate font-medium">{i.name}</span><span className="block text-xs text-muted-foreground">{i.branch} · {i.cartons} carton(s) left</span></span>
                      <span className={`inline-flex shrink-0 items-center gap-1 text-xs font-medium ${lv.cls}`}><lv.Icon className="h-3.5 w-3.5" aria-hidden="true" />{lv.label}</span>
                    </div>
                  );
                })}
              </ListCard>
            </Section>
          )}

          {/* everyone: my tasks */}
          <Section title="My tasks">
            <ListCard title="Open tasks" items={data.tasks} empty="No open tasks." action={<Link href={link("Tasks")} className="text-xs text-primary hover:underline v5:max-md:inline-flex v5:max-md:min-h-11 v5:max-md:items-center v5:max-md:text-sm">All my tasks</Link>}>
              {data.tasks.map((t) => (
                <Link key={t.id || t._id} href={link("Tasks")} className="flex items-center justify-between gap-2 py-2 text-sm hover:bg-muted/40 v5:max-md:min-h-11 v5:max-md:py-2.5">
                  <span className="min-w-0"><span className="block truncate font-medium">{t.title}</span>{t.dueDate && <span className="block text-xs text-muted-foreground">Due {t.dueDate}</span>}</span>
                  {t.overdue ? <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-red-700 dark:text-red-400"><AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />Overdue</span>
                    : <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />{t.status === "in_progress" ? "In progress" : "Open"}</span>}
                </Link>
              ))}
            </ListCard>
          </Section>

          {data.roles.length === 0 && !userData?.user?.isAdmin && (
            <p className="text-sm text-muted-foreground">Your administrator decides what else you see here: sales, accounts or stores figures come with those permissions.</p>
          )}
        </>
      )}
    </div>
  );
}
