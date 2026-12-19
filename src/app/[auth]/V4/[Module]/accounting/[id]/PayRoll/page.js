"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import moment from "moment";
import { format } from "date-fns";
import {
  Wallet,
  Users,
  Clock,
  Hourglass,
  Download,
  Loader2,
  Plus,
  Search,
  X,
  Calendar as CalendarIcon,
} from "lucide-react";

import { useUser } from "@/components/UserProvider";
import {
  ErrorMessage,
  SuccessToast,
} from "../../../../../../../../Functions/Mics";
import api from "@/lib/api";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const naira = (v) =>
  `₦${num(v).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const STATUS_CLASS = {
  Pending: "bg-amber-500 hover:bg-amber-500 text-white",
  Paid: "bg-emerald-600 hover:bg-emerald-600 text-white",
  Reversed: "bg-red-600 hover:bg-red-600 text-white",
};

function KpiCard({ title, value, sub, icon: Icon, accent = "" }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className={`h-5 w-5 ${accent || "text-muted-foreground"}`} />
      </CardHeader>
      <CardContent>
        <div className={`text-xl lg:text-2xl font-bold break-all ${accent}`}>{value}</div>
        {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

function RowsSkeleton() {
  return Array.from({ length: 5 }).map((_, i) => (
    <TableRow key={i}>
      {Array.from({ length: 6 }).map((__, j) => (
        <TableCell key={j}>
          <div className="h-5 animate-pulse rounded bg-muted" />
        </TableCell>
      ))}
    </TableRow>
  ));
}

export default function PayrollDashboard() {
  const user = useUser();
  const router = useRouter();
  const params = useParams();

  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  // how each staff member's Net salary is split, and the pension % (backend lib/payroll/structure.js);
  // the last splits used are remembered on this device for next month
  const SPLITS_KEY = "bade-payroll-splits";
  const defaultSplits = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(SPLITS_KEY) || "null");
      if (Array.isArray(saved) && saved.length) return saved.map((s) => ({ name: String(s.name || ""), percent: String(s.percent ?? "") }));
    } catch {}
    return [{ name: "Basic", percent: "50" }, { name: "Housing", percent: "20" }, { name: "Transport", percent: "30" }];
  };
  // other deductions (2026-12-17): a % of the salary or a fixed ₦ each, for everyone (HR can
  // change one payslip later); remembered on this device like the splits
  const DEDUCTIONS_KEY = "bade-payroll-deductions";
  const defaultDeductions = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(DEDUCTIONS_KEY) || "null");
      if (Array.isArray(saved)) return saved.map((d) => ({ name: String(d.name || ""), type: d.type === "fixed" ? "fixed" : "percent", value: String(d.value ?? "") }));
    } catch {}
    return [];
  };
  const [form, setForm] = useState({ title: "", date: new Date(), description: "", splits: [], pensionRate: "", deductions: [], autoEmail: true });
  useEffect(() => { setForm((f) => (f.splits.length ? f : { ...f, splits: defaultSplits(), deductions: defaultDeductions() })); }, []);
  const splitTotal = Math.round(form.splits.reduce((s, x) => s + (Number(x.percent) || 0), 0) * 100) / 100;
  const splitsOk = form.splits.length > 0 && form.splits.every((x) => x.name.trim() && Number(x.percent) > 0) && Math.abs(splitTotal - 100) < 0.001;
  const pensionOk = form.pensionRate !== "" && Number(form.pensionRate) >= 0 && Number(form.pensionRate) <= 100;
  const setSplit = (i, patch) => setForm((f) => ({ ...f, splits: f.splits.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  const setDeduction = (i, patch) => setForm((f) => ({ ...f, deductions: f.deductions.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  const dedNames = form.deductions.map((d) => d.name.trim().toLowerCase());
  const deductionsOk = form.deductions.every((d, i) => d.name.trim() && dedNames.indexOf(d.name.trim().toLowerCase()) === i && d.name.trim().toLowerCase() !== "pension" && Number(d.value) > 0 && (d.type === "fixed" || Number(d.value) <= 100));
  // on ₦100,000: what comes off and what is left (the preview under the deductions)
  const sampleOff = form.deductions.reduce((t, d) => t + (Number(d.value) > 0 ? (d.type === "fixed" ? Number(d.value) : 1000 * Number(d.value)) : 0), 0) + (pensionOk ? 1000 * Number(form.pensionRate) : 0);

  const me = user?.user?.user || {};
  const canCreate = Boolean(me.isHRM || me.isAdmin);

  const load = useCallback(async () => {
    try {
      setError("");
      const res = await api.get(`/api/PayRoll`);
      const body = res.data || {};
      if (!res.ok) throw new Error(body.error || "Failed to load payrolls");
      setData(body);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (user?.user) load();
  }, [user, load]);

  // opened from Accounting (/V4/accounting/...) or from the HR app (/V4/Payroll)
  const detailHref = (id) =>
    params.Module ? `/${params.auth}/V4/${params.Module}/${params.Module}/PayRoll/PayRoll/${id}` : `/${params.auth}/V4/Payroll/${id}`;

  const rows = useMemo(() => {
    const list = data?.data || [];
    const q = query.trim().toLowerCase();
    return list.filter(
      (p) =>
        (!statusFilter || p.status === statusFilter) &&
        (!q || String(p.title || "").toLowerCase().includes(q) || String(p.description || "").toLowerCase().includes(q))
    );
  }, [data, query, statusFilter]);

  const createPayroll = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.date || !splitsOk || !pensionOk || !deductionsOk) return;
    setCreating(true);
    try {
      const splits = form.splits.map((x) => ({ name: x.name.trim(), percent: Number(x.percent) }));
      const res = await api.post(`/api/PayRoll`, {
          data: {
            title: form.title.trim(),
            date: format(form.date, "yyyy-MM-dd"),
            description: form.description.trim(),
            splits,
            pensionRate: Number(form.pensionRate),
            deductions: form.deductions.map((d) => ({ name: d.name.trim(), type: d.type, value: Number(d.value) })),
            autoEmailPayslips: form.autoEmail,
          },
        }, {
        headers: { "idempotency-key": `payroll-create-${crypto.randomUUID()}` },
      });
      const body = res.data || {};
      if (!res.ok) throw new Error(body.error || "Failed to create payroll");
      try {
        localStorage.setItem(SPLITS_KEY, JSON.stringify(splits));
        localStorage.setItem(DEDUCTIONS_KEY, JSON.stringify(form.deductions.map((d) => ({ name: d.name.trim(), type: d.type, value: Number(d.value) }))));
      } catch {}
      const skipped = body.skippedNoSalary || [];
      SuccessToast(`Payroll created for ${body.staff} staff${skipped.length ? `. Left off (no Net salary on their record): ${skipped.slice(0, 5).join(", ")}${skipped.length > 5 ? "…" : ""}` : ""}`);
      setCreateOpen(false);
      setForm({ title: "", date: new Date(), description: "", splits: defaultSplits(), pensionRate: "", deductions: defaultDeductions(), autoEmail: true });
      router.push(detailHref(body._id)); // backend returns the id already encrypted
    } catch (err) {
      ErrorMessage(err.message || "Failed to create payroll. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  const exportCsv = () => {
    if (!rows.length) return;
    const cell = (v) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [
      ["Title", "Pay period", "Status", "Payslips", "Net pay", "Prepared by", "Paid on", "Reversed on"].join(","),
      ...rows.map((p) =>
        [
          p.title,
          moment(p.date).format("YYYY-MM"),
          p.status,
          p.entryCount ?? 0,
          num(p.totalAmount),
          [p.processedBy?.firstName, p.processedBy?.lastName].filter(Boolean).join(" "),
          p.paidAt ? moment(p.paidAt).format("YYYY-MM-DD") : "",
          p.reversedAt ? moment(p.reversedAt).format("YYYY-MM-DD") : "",
        ].map(cell).join(",")
      ),
    ].join("\n");
    const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `payrolls_${moment().format("YYYY-MM-DD")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Payroll</h1>
          <p className="mt-1 text-muted-foreground">Salary runs, payslips and payments</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" className="gap-2" onClick={exportCsv} disabled={!rows.length}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          {canCreate && (
            <Button className="gap-2 bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> New payroll
            </Button>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Total paid out" value={data ? naira(data.payout) : "…"} sub="Paid payrolls only" icon={Wallet} accent="text-emerald-600" />
        <KpiCard title="Active employees" value={data ? data.staff : "…"} icon={Users} />
        <KpiCard title="Payrolls awaiting payment" value={data ? data.pendingCount : "…"} icon={Hourglass} />
        <KpiCard title="Pending net pay" value={data ? naira(data.pendingAmount) : "…"} icon={Clock} accent="text-amber-600" />
      </div>

      {/* Records */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Payroll records</CardTitle>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <div className="relative sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search payrolls…" className="pl-8 text-base sm:text-sm" />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-md border bg-background px-3 text-base sm:text-sm"
            >
              <option value="">All statuses</option>
              <option value="Pending">Pending</option>
              <option value="Paid">Paid</option>
              <option value="Reversed">Reversed</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="py-10 text-center text-muted-foreground">
              {error}
              <div className="mt-3">
                <Button variant="outline" size="sm" onClick={load}>Try again</Button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Title</TableHead>
                    <TableHead>Pay period</TableHead>
                    <TableHead className="text-center">Payslips</TableHead>
                    <TableHead className="text-right">Net pay</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Prepared by</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!data && <RowsSkeleton />}
                  {data && rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="py-16 text-center text-muted-foreground">
                        {data.data.length ? "No payroll matches your filters." : "No payroll records yet."}
                      </TableCell>
                    </TableRow>
                  )}
                  {rows.map((p) => (
                    <TableRow key={p._id} className="cursor-pointer hover:bg-muted/50" onClick={() => router.push(detailHref(p._id))}>
                      <TableCell className="font-medium">
                        <Link href={detailHref(p._id)} className="hover:underline" onClick={(e) => e.stopPropagation()}>
                          {String(p.title || "").toUpperCase()}
                        </Link>
                        {p.description && <div className="max-w-xs truncate text-xs text-muted-foreground">{p.description}</div>}
                      </TableCell>
                      <TableCell>{moment(p.date).format("MMM YYYY")}</TableCell>
                      <TableCell className="text-center">{p.entryCount ?? 0}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{naira(p.totalAmount)}</TableCell>
                      <TableCell>
                        <Badge className={STATUS_CLASS[p.status] || ""}>{p.status}</Badge>
                        {p.paidAt && p.status === "Paid" && (
                          <div className="mt-1 text-xs text-muted-foreground">{moment(p.paidAt).format("DD MMM YYYY")}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {[p.processedBy?.firstName, p.processedBy?.lastName].filter(Boolean).join(" ") || "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create payroll */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New payroll</DialogTitle>
            <DialogDescription>
              Each active staff member&apos;s Net salary (from their record) is split as you set below, and the pension comes out of it. Paystack pays what is left.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createPayroll} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="title">Title <span className="text-red-500">*</span></Label>
              <Input
                id="title"
                placeholder="October salaries"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
                maxLength={100}
                className="text-base sm:text-sm"
              />
              <p className="text-xs text-muted-foreground">Saved as PAY/{form.title.trim() || "…"}/{form.date ? form.date.getFullYear() : ""}</p>
            </div>
            <div className="space-y-2">
              <Label>Payroll date <span className="text-red-500">*</span></Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" className={cn("w-full justify-start text-left font-normal", !form.date && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {form.date ? format(form.date, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar mode="single" selected={form.date} onSelect={(d) => setForm({ ...form, date: d })} />
                </PopoverContent>
              </Popover>
            </div>
            {/* salary splits */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>How the salary is split <span className="text-red-500">*</span></Label>
                <span className={cn("text-xs font-medium", Math.abs(splitTotal - 100) < 0.001 ? "text-emerald-700" : "text-red-600")}>{splitTotal}% of 100%</span>
              </div>
              <div className="space-y-2">
                {form.splits.map((x, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input aria-label={`Split ${i + 1} name`} placeholder="e.g. Basic" value={x.name} maxLength={40} onChange={(e) => setSplit(i, { name: e.target.value })} className="text-base sm:text-sm" />
                    <div className="relative w-28 shrink-0">
                      <Input aria-label={`Split ${i + 1} %`} type="number" inputMode="decimal" min="0" max="100" step="0.01" value={x.percent} onChange={(e) => setSplit(i, { percent: e.target.value })} className="pr-7 text-right text-base sm:text-sm" />
                      <span className="pointer-events-none absolute right-2.5 top-2.5 text-xs text-muted-foreground">%</span>
                    </div>
                    <Button type="button" variant="ghost" size="icon" aria-label="Remove this split" disabled={form.splits.length <= 1} onClick={() => setForm((f) => ({ ...f, splits: f.splits.filter((_, j) => j !== i) }))}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button type="button" variant="outline" size="sm" disabled={form.splits.length >= 15} onClick={() => setForm((f) => ({ ...f, splits: [...f.splits, { name: "", percent: "" }] }))}>
                <Plus className="mr-1 h-4 w-4" /> Add a split
              </Button>
              <p className="text-xs text-muted-foreground">The splits must add up to 100%. They show on every payslip, e.g. Basic 50% of a ₦100,000 salary = ₦50,000.</p>
            </div>
            {/* pension */}
            <div className="space-y-2">
              <Label htmlFor="pensionRate">Pension deduction <span className="text-red-500">*</span></Label>
              <div className="relative w-40">
                <Input id="pensionRate" type="number" inputMode="decimal" min="0" max="100" step="0.01" placeholder="e.g. 8" value={form.pensionRate} onChange={(e) => setForm({ ...form, pensionRate: e.target.value })} required className="pr-7 text-base sm:text-sm" />
                <span className="pointer-events-none absolute right-2.5 top-2.5 text-xs text-muted-foreground">%</span>
              </div>
              <p className="text-xs text-muted-foreground">
                A % of each salary, taken out before Paystack pays. Enter 0 if there is none.
                {pensionOk && Number(form.pensionRate) > 0 ? ` On ₦100,000: pension ₦${(1000 * Number(form.pensionRate)).toLocaleString("en-NG")}, take-home ₦${(100000 - 1000 * Number(form.pensionRate)).toLocaleString("en-NG")}.` : ""}
              </p>
            </div>
            {/* other deductions */}
            <div className="space-y-2">
              <Label>Other deductions</Label>
              {form.deductions.length > 0 && (
                <div className="space-y-2">
                  {form.deductions.map((d, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2">
                      <Input aria-label={`Deduction ${i + 1} name`} placeholder="e.g. NHF, PAYE, Union dues" value={d.name} maxLength={40} onChange={(e) => setDeduction(i, { name: e.target.value })} className="min-w-36 flex-1 text-base sm:text-sm" />
                      <select aria-label={`Deduction ${i + 1}: % or ₦`} value={d.type} onChange={(e) => setDeduction(i, { type: e.target.value })} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
                        <option value="percent">% of salary</option>
                        <option value="fixed">₦ fixed</option>
                      </select>
                      <div className="relative w-28 shrink-0">
                        <Input aria-label={`Deduction ${i + 1} ${d.type === "fixed" ? "amount" : "%"}`} type="number" inputMode="decimal" min="0" max={d.type === "fixed" ? undefined : "100"} step="0.01" value={d.value} onChange={(e) => setDeduction(i, { value: e.target.value })} className={cn("text-right text-base sm:text-sm", d.type === "fixed" ? "pl-6" : "pr-7")} />
                        <span className={cn("pointer-events-none absolute top-2.5 text-xs text-muted-foreground", d.type === "fixed" ? "left-2.5" : "right-2.5")}>{d.type === "fixed" ? "₦" : "%"}</span>
                      </div>
                      <Button type="button" variant="ghost" size="icon" aria-label="Remove this deduction" onClick={() => setForm((f) => ({ ...f, deductions: f.deductions.filter((_, j) => j !== i) }))}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              <Button type="button" variant="outline" size="sm" disabled={form.deductions.length >= 15} onClick={() => setForm((f) => ({ ...f, deductions: [...f.deductions, { name: "", type: "percent", value: "" }] }))}>
                <Plus className="mr-1 h-4 w-4" /> Add a deduction
              </Button>
              <p className={cn("text-xs", deductionsOk ? "text-muted-foreground" : "text-red-600")}>
                {deductionsOk
                  ? `The same for everyone; you can change or remove one on a single payslip after. They go to Pay Roll in the books.${form.deductions.length && pensionOk ? ` On ₦100,000: ₦${sampleOff.toLocaleString("en-NG")} off, take-home ₦${(100000 - sampleOff).toLocaleString("en-NG")}.` : ""}`
                  : "Give each deduction a different name (not Pension) and an amount above 0 (at most 100%)."}
              </p>
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={form.autoEmail} onChange={(e) => setForm({ ...form, autoEmail: e.target.checked })} className="mt-1" />
              <span>Email every staff member their payslip when this payroll is paid. <span className="text-muted-foreground">(You can also send them any time from the payroll.)</span></span>
            </label>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Notes about this payroll run…"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={3}
                maxLength={500}
                className="text-base sm:text-sm"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>Cancel</Button>
              <Button type="submit" disabled={creating || !form.title.trim() || !form.date || !splitsOk || !pensionOk || !deductionsOk} className="bg-emerald-600 text-white hover:bg-emerald-700">
                {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Create payroll
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
