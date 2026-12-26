"use client";

// HR manager dashboard (HR managers and admins; backend controllers/hrmDashboard.js):
//   staff, team tasks (assign + track, lib/teamTasks.js), sales targets and payroll for every business;
//   leave (on leave today, waiting for a decision, the next 14 days) and appraisals (open cycles,
//   where each review is, what's overdue) when the business has the Human Resources app.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  RefreshCw,
  Sparkles,
  Target,
  UserPlus,
  UsersRound,
  Wallet,
} from "lucide-react";
import api from "@/lib/api";
import { useErpBase } from "@/lib/useErpBase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TaskForm, TaskList } from "@/app/Components/TeamTasks";
import Fold from "@/components/erp/Fold";
import { businessCurrency } from "@/lib/currency";

const displayName = (p) => [p?.firstName, p?.lastName].filter(Boolean).join(" ") || p?.name || "Staff member";
const fmt = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00+01:00`).toLocaleDateString("en-NG", { day: "numeric", month: "short" }) : "");
const money = (v, c, dp = 0) => `${c}${(Number(v) || 0).toLocaleString("en-NG", { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;
const STAGE = [
  ["self", "Self-review", "bg-slate-400"],
  ["manager", "Manager", "bg-sky-500"],
  ["hr", "HR sign-off", "bg-amber-500"],
  ["acknowledge", "To acknowledge", "bg-violet-500"],
  ["done", "Done", "bg-emerald-600"],
];

export default function HrmDashboard({ userData }) {
  const { auth } = useParams() || {};
  const base = useErpBase();
  const [data, setData] = useState(null);
  const [payroll, setPayroll] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [taskRefresh, setTaskRefresh] = useState(0);
  const currency = businessCurrency(userData?.business).Symbol;

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const [d, p] = await Promise.all([api.get("/api/HRM/dashboard"), api.get("/api/PayRoll")]);
    if (d.ok) setData(d.data?.data || null);
    else setError(d.error || "Could not load the HR dashboard");
    setPayroll(p.ok ? p.data || {} : null);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const people = data?.activeUsers || [];
  const t = data?.tasks || { open: 0, inProgress: 0, overdue: 0, doneThisMonth: 0 };
  const leave = data?.leave;
  const ap = data?.appraisals;
  const hrApp = Boolean(data?.hrApp);

  return (
    <section className="space-y-6 v5:max-md:space-y-4 v5:max-md:[&_[data-slot=card]]:gap-3 v5:max-md:[&_[data-slot=card]]:py-4 v5:max-md:[&_[data-slot=card-content]]:px-4 v5:max-md:[&_[data-slot=card-header]]:px-4" aria-labelledby="hr-dashboard-title">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-xl border bg-gradient-to-br from-emerald-50 via-background to-background p-5 v5:max-md:p-4 dark:from-emerald-950/30">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">People operations</p>
          <h2 id="hr-dashboard-title" className="mt-1 text-2xl font-semibold">HR overview</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {data ? `${data.staff.active} active staff${hrApp ? ` · ${leave.onLeave.length} on leave today` : ""} · ${t.open + t.inProgress} open task${t.open + t.inProgress === 1 ? "" : "s"}` : "Your team at a glance."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm"><Link href={`${base}/Tasks`}>All tasks</Link></Button>
          {hrApp && <Button asChild variant="outline" size="sm"><Link href={`${base}/Appraisals`}>Human Resources</Link></Button>}
          {hrApp && <Button asChild variant="outline" size="sm"><Link href={`${base}/Recruitment`}>Recruitment</Link></Button>}
          <Button type="button" variant="outline" size="sm" onClick={load} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></Button>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-md border-l-4 border-rose-500 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
          <span>{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={load}>Retry</Button>
        </div>
      )}

      {/* headline figures */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric icon={UsersRound} label="Active staff" value={data?.staff.active} hint={data?.staff.suspended ? `${data.staff.suspended} suspended` : undefined} tone="emerald" loading={loading} />
        <Metric icon={ClipboardList} label="Open tasks" value={data ? t.open + t.inProgress : undefined} hint={t.overdue ? `${t.overdue} overdue` : `${t.doneThisMonth} done this month`} alert={t.overdue > 0} tone="rose" loading={loading} />
        {hrApp ? (
          <>
            <Metric icon={CalendarDays} label="On leave today" value={leave.onLeave.length} hint={leave.pendingCount ? `${leave.pendingCount} request${leave.pendingCount === 1 ? "" : "s"} waiting` : "No requests waiting"} alert={leave.pendingCount > 0} tone="amber" loading={loading} />
            <Metric icon={ClipboardCheck} label="Appraisals to sign off" value={ap.toSignOff} hint={ap.overdue ? `${ap.overdue} review${ap.overdue === 1 ? "" : "s"} overdue` : `${ap.cycles.length} open cycle${ap.cycles.length === 1 ? "" : "s"}`} alert={ap.overdue > 0} tone="violet" loading={loading} />
          </>
        ) : (
          <>
            <Metric icon={Wallet} label="Pending payroll" value={payroll ? money(payroll.pendingAmount, currency) : "—"} hint={payroll ? `${payroll.pendingCount ?? 0} run(s) awaiting payment` : undefined} tone="amber" loading={loading} />
            <Metric icon={Target} label="Staff with sales targets" value={data?.salesKpis.length} tone="violet" loading={loading} />
          </>
        )}
      </div>

      {/* team tasks */}
      <Fold title="Team tasks" summary="Open tasks, assign a task">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.9fr)]">
        <Card className="min-w-0">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base"><ClipboardList className="h-4 w-4 text-rose-600" /> Team tasks</CardTitle>
              <CardDescription>The people they&apos;re assigned to update them; you see it here.</CardDescription>
            </div>
            <Link href={`${base}/Tasks`} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">All <ArrowRight className="h-3 w-3" /></Link>
          </CardHeader>
          <CardContent>
            <TaskList scope="team" people={people} refreshKey={taskRefresh} limit={6} onChanged={load} emptyText="No open team tasks. Assign one on the right." />
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><UserPlus className="h-4 w-4 text-emerald-700" /> Assign a team task</CardTitle>
            <CardDescription>The person is told straight away and updates it from their Tasks page.</CardDescription>
          </CardHeader>
          <CardContent>
            <TaskForm people={people} onSaved={() => { setTaskRefresh((n) => n + 1); load(); }} />
          </CardContent>
        </Card>
      </div>
      </Fold>

      {/* Human Resources: leave and appraisals */}
      <Fold title="Leave and appraisals" summary="Who is away, requests waiting, review progress">
      {hrApp ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="min-w-0">
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base"><CalendarDays className="h-4 w-4 text-amber-600" /> Leave</CardTitle>
                <CardDescription>Today, the next 14 days, and requests waiting for a decision.</CardDescription>
              </div>
              <Link href={`${base}/Appraisals?tab=leave`} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">Open <ArrowRight className="h-3 w-3" /></Link>
            </CardHeader>
            <CardContent className="space-y-4">
              <LeaveGroup title="On leave today" rows={leave.onLeave} empty="Everyone's in today." render={(l) => (l.backIn <= 1 ? "Back tomorrow" : `Back in ${l.backIn} days`)} />
              <LeaveGroup title="Waiting for a decision" rows={leave.pending} empty="No requests waiting." alert render={(l) => `${fmt(l.startDate)} – ${fmt(l.endDate)}`} />
              <LeaveGroup title="Starting in the next 14 days" rows={leave.upcoming} empty="Nothing booked." render={(l) => `${fmt(l.startDate)} – ${fmt(l.endDate)}`} />
            </CardContent>
          </Card>
          <Card className="min-w-0">
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base"><ClipboardCheck className="h-4 w-4 text-violet-600" /> Appraisals</CardTitle>
                <CardDescription>Where each open cycle&apos;s reviews are.</CardDescription>
              </div>
              <Link href={`${base}/Appraisals?tab=cycles`} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">Open <ArrowRight className="h-3 w-3" /></Link>
            </CardHeader>
            <CardContent className="space-y-5">
              {ap.cycles.length === 0 && <p className="py-4 text-sm text-muted-foreground">No appraisal cycle is open.</p>}
              {ap.cycles.map((c) => (
                <div key={c.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium">{c.name}</span>
                    <span className="text-xs text-muted-foreground">{c.done}/{c.total} done{c.overdue ? <span className="ml-1 font-medium text-rose-600">· {c.overdue} overdue</span> : null}</span>
                  </div>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${c.name} progress`}>
                    {STAGE.map(([k, , cls]) => (c.stages[k] ? <div key={k} className={cls} style={{ width: `${(c.stages[k] / Math.max(1, c.total)) * 100}%` }} /> : null))}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    {STAGE.map(([k, label, cls]) => (
                      <span key={k} className="inline-flex items-center gap-1"><span className={`h-2 w-2 rounded-full ${cls}`} />{label} {c.stages[k] || 0}</span>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : (
        data && (
          <Card className="border-dashed">
            <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                <p className="text-sm text-muted-foreground">Add the <b>Human Resources</b> app to see staff leave and appraisals here: leave requests and approvals, and self → manager → HR reviews.</p>
              </div>
              {userData?.user?.isAdmin && <Button asChild size="sm" variant="outline"><Link href={`/${auth}/Apps`}>App store</Link></Button>}
            </CardContent>
          </Card>
        )
      )}
      </Fold>

      {/* staff and sales */}
      <Fold title="Staff, departments and payroll" summary="Sales targets, staff by department, payroll">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.9fr)]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Target className="h-4 w-4 text-emerald-700" /> Staff sales targets</CardTitle>
            <CardDescription>Achieved sales against each target, as on the main dashboard.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading && !data ? <Rows /> : (data?.salesKpis || []).length ? data.salesKpis.map((p) => {
              const pct = Number(p.percentage) || 0;
              return (
                <div key={p.userId || p._id} className="grid gap-2 sm:grid-cols-[minmax(140px,0.8fr)_minmax(0,1.4fr)] sm:items-center">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{displayName(p)}</p>
                    <p className="text-xs text-muted-foreground">{money(p.totalSales, currency)} of {money(p.salesTarget, currency)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, pct)} aria-label={`${displayName(p)} sales target`}>
                      <div className={`h-full rounded-full ${pct >= 100 ? "bg-emerald-600" : pct >= 50 ? "bg-sky-500" : "bg-amber-500"}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
                    </div>
                    <span className="w-14 text-right text-xs font-semibold tabular-nums">{pct.toFixed(1)}%</span>
                  </div>
                </div>
              );
            }) : <p className="py-6 text-sm text-muted-foreground">No staff have a sales target. Set one on a user&apos;s page (Work details).</p>}
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><Building2 className="h-4 w-4 text-sky-600" /> Staff by department</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(data?.staff.byDepartment || []).map((d) => (
                <div key={d.name} className="flex items-center gap-2 text-sm">
                  <span className="w-36 truncate">{d.name}</span>
                  <div className="h-2 flex-1 rounded-full bg-muted"><div className="h-2 rounded-full bg-sky-500" style={{ width: `${(d.count / Math.max(1, data.staff.active)) * 100}%` }} /></div>
                  <span className="w-6 text-right tabular-nums text-xs">{d.count}</span>
                </div>
              ))}
              {data && !data.staff.byDepartment.length && <p className="text-sm text-muted-foreground">No active staff.</p>}
              <Link href={`${base}/Settings?tab=departments`} className="inline-block pt-1 text-xs text-muted-foreground hover:text-foreground">Manage departments →</Link>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><Wallet className="h-4 w-4 text-emerald-700" /> Payroll</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {!payroll ? <p className="text-muted-foreground">Payroll summary unavailable.</p> : (
                <>
                  <Line label="Paid out" value={money(payroll.payout, currency, 2)} />
                  <Line label="Awaiting payment" value={`${payroll.pendingCount ?? 0} run(s) · ${money(payroll.pendingAmount, currency, 2)}`} />
                  {(payroll.data || []).slice(0, 3).map((run) => (
                    <div key={run._id} className="flex items-center justify-between gap-2 border-t pt-2 text-xs">
                      <span className="truncate">{run.title || "Payroll run"}</span>
                      <span className="shrink-0 text-muted-foreground">{money(run.totalAmount, currency)} · {run.status}</span>
                    </div>
                  ))}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      </Fold>
    </section>
  );
}

function Metric({ icon: Icon, label, value, hint, tone, alert, loading }) {
  const tones = { emerald: "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40", rose: "text-rose-700 bg-rose-50 dark:bg-rose-950/40", amber: "text-amber-700 bg-amber-50 dark:bg-amber-950/40", violet: "text-violet-700 bg-violet-50 dark:bg-violet-950/40" };
  return (
    <Card className="shadow-none v5:max-md:py-0!">
      <CardContent className="flex items-start justify-between gap-3 p-4 v5:max-md:p-3!">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{loading && value === undefined ? "…" : value ?? 0}</p>
          {hint && <p className={`mt-0.5 flex items-center gap-1 text-xs ${alert ? "font-medium text-rose-600" : "text-muted-foreground"}`}>{alert && <AlertTriangle className="h-3 w-3" />}{hint}</p>}
        </div>
        <span className={`rounded-lg p-2 ${tones[tone]}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
      </CardContent>
    </Card>
  );
}

function LeaveGroup({ title, rows, empty, render, alert }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}{rows.length ? ` · ${rows.length}` : ""}</p>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : (
        <div className="divide-y rounded-md border">
          {rows.slice(0, 5).map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{l.employee?.name}</p>
                <p className="text-xs text-muted-foreground">{l.type}{l.days ? ` · ${l.days} day${l.days === 1 ? "" : "s"}` : ""}</p>
              </div>
              <span className={`flex shrink-0 items-center gap-1 text-xs ${alert ? "font-medium text-amber-700" : "text-muted-foreground"}`}><Clock3 className="h-3 w-3" />{render(l)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const Line = ({ label, value }) => (
  <div className="flex items-center justify-between gap-2"><span className="text-muted-foreground">{label}</span><span className="font-medium tabular-nums">{value}</span></div>
);
function Rows() {
  return <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-9 animate-pulse rounded bg-muted" />)}</div>;
}
