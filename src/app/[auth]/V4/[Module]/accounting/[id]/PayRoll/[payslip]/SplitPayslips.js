"use client";

// Payslips of a payroll by salary splits (backend lib/payroll/structure.js, owner 2026-12-06): each
// staff member's Net salary, split by the payroll's %s, the pension and the take-home Paystack pays.
// Payslips are PDFs on the business's letterhead (lib/payroll/payslipPdf.js): download one, email
// one, or email them all (lib/payroll/payslips.js). They also go out by themselves when the payroll
// is paid, unless the payroll's box was unticked.
// Other deductions (2026-12-17): the payroll's for everyone; while the payroll is pending HR can
// change, remove or add one on a single payslip (PATCH /api/payslip/Edit { deductions: [{ name, amount }] }).

import { useMemo, useState } from "react";
import moment from "moment";
import { CheckCircle2, Download, Loader2, Mail, Pencil, Plus, Search, Send, Trash2, X, XCircle } from "lucide-react";
import backendApi, { API_URL } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorMessage, SuccessToast } from "../../../../../../../../../Functions/Mics";

const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const nameOf = (e) => [e.employeeId?.firstName, e.employeeId?.lastName].filter(Boolean).join(" ") || e.employeeName || "Staff";

export default function SplitPayslips({ payroll, perms, isPending, onChanged, onRemove, busy: outerBusy }) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState("");
  const entries = payroll.entries || [];
  const splits = payroll.splits || [];
  const sentCount = entries.filter((e) => e.payslipSentAt).length;
  const deductions = payroll.deductions || [];
  const hasDeductions = deductions.length > 0 || entries.some((e) => (e.deductions || []).length);
  const canAdjust = perms.manage && isPending && !payroll.payout;
  const [editing, setEditing] = useState(null); // { entry, rows: [{ name, amount, original }] }

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => !q || [nameOf(e), e.DEPT, e.JOB_ROLE, e.employeeId?.staffId, e.employeeId?.employeeCode, e.employeeId?.Email].some((v) => String(v || "").toLowerCase().includes(q)));
  }, [entries, query]);

  const total = useMemo(() => {
    const t = { salary: 0, pension: 0, deductions: 0, takeHome: 0, parts: splits.map(() => 0) };
    for (const e of entries) {
      t.salary += Number(e.salary ?? e.GROSS ?? 0);
      t.pension += Number(e.pension ?? e.PENSION ?? 0);
      t.deductions += Number(e.deductionsTotal || 0);
      t.takeHome += Number(e.takeHome ?? e.NET_PAYABLE ?? 0);
      splits.forEach((s, i) => { t.parts[i] += Number((e.components || []).find((c) => c.name === s.name)?.amount || 0); });
    }
    return t;
  }, [entries, splits]);

  const send = async (entry, resend = false) => {
    setBusy(entry ? `send-${entry._id}` : "send-all");
    const r = await backendApi.post(`/api/payroll/${payroll._id}/payslips/send`, entry ? { entryId: entry._id } : { resend });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "The payslips could not be sent");
    SuccessToast(r.data?.message || "Sent");
    onChanged?.();
  };

  const openEdit = (entry) => setEditing({ entry, rows: (entry.deductions || []).map((d) => ({ name: d.name, amount: String(d.amount), original: true })) });
  const setRow = (i, patch) => setEditing((ed) => ({ ...ed, rows: ed.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));
  const saveEdit = async () => {
    const { entry, rows } = editing;
    const kept = rows.filter((r) => r.name.trim());
    if (kept.some((r) => !(Number(r.amount) >= 0))) return ErrorMessage("Enter an amount of ₦0 or more for each deduction.");
    // what changed: removed ones go as ₦0
    const names = new Set(kept.map((r) => r.name.trim().toLowerCase()));
    const changes = [
      ...kept.map((r) => ({ name: r.name.trim(), amount: Number(r.amount) || 0 })),
      ...(entry.deductions || []).filter((d) => !names.has(d.name.toLowerCase())).map((d) => ({ name: d.name, amount: 0 })),
    ];
    if (!changes.length) return setEditing(null);
    setBusy(`edit-${entry._id}`);
    const r = await backendApi.patch(`/api/payslip/Edit?payroll=${payroll._id}&payslip=${entry._id}`, { deductions: changes });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "The deductions were not saved");
    SuccessToast(r.data?.message || "Saved");
    setEditing(null);
    onChanged?.();
  };
  const editTakeHome = editing
    ? Number(editing.entry.salary ?? editing.entry.GROSS ?? 0) - Number(editing.entry.pension ?? editing.entry.PENSION ?? 0) - editing.rows.reduce((t, r) => t + (r.name.trim() ? Number(r.amount) || 0 : 0), 0)
    : 0;

  const download = async (entry) => {
    setBusy(`pdf-${entry._id}`);
    try {
      const res = await fetch(`${API_URL}/api/payroll/${payroll._id}/payslips/${entry._id}/pdf`, { credentials: "include" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "The payslip could not be made");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Payslip - ${nameOf(entry)} - ${moment(payroll.date).format("MMMM YYYY")}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      ErrorMessage(err.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Payslips</CardTitle>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              {splits.map((s) => <Badge key={s.name} variant="secondary">{s.name} {s.percent}%</Badge>)}
              <Badge variant="outline">Pension {payroll.pensionRate}%</Badge>
              {deductions.map((d) => <Badge key={d.name} variant="outline">{d.name} {d.type === "fixed" ? naira(d.value) : `${d.value}%`}</Badge>)}
              <span className="ml-1 text-muted-foreground">
                <Mail className="mr-1 inline h-3.5 w-3.5" />
                {sentCount} of {entries.length} payslips emailed{payroll.autoEmailPayslips === false ? " · not emailed automatically when paid" : " · emailed automatically when paid"}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, staff ID, department…" className="pl-8 text-base sm:text-sm" />
            </div>
            {perms.manage && (
              <Button size="sm" className="gap-2" onClick={() => send(null, sentCount === entries.length)} disabled={busy !== "" || !entries.length}>
                {busy === "send-all" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {sentCount === entries.length && entries.length ? "Send all again" : sentCount ? "Send the rest" : "Send payslips"}
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-10">#</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead className="text-right">Salary</TableHead>
                {splits.map((s) => <TableHead key={s.name} className="text-right">{s.name} <span className="text-xs font-normal text-muted-foreground">{s.percent}%</span></TableHead>)}
                <TableHead className="text-right">Pension <span className="text-xs font-normal text-muted-foreground">{payroll.pensionRate}%</span></TableHead>
                {hasDeductions && <TableHead className="text-right">Deductions</TableHead>}
                <TableHead className="text-right font-semibold">Take-home</TableHead>
                <TableHead>Payslip</TableHead>
                <TableHead className="w-28 text-center">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!rows.length && (
                <TableRow><TableCell colSpan={7 + splits.length + (hasDeductions ? 1 : 0)} className="py-10 text-center text-muted-foreground">{entries.length ? "No payslip matches your search." : "This payroll has no payslips."}</TableCell></TableRow>
              )}
              {rows.map((e, i) => (
                <TableRow key={e._id}>
                  <TableCell>{i + 1}</TableCell>
                  <TableCell>
                    <div className="font-medium">{nameOf(e)}</div>
                    <div className="text-xs text-muted-foreground">{[e.DEPT, e.JOB_ROLE].filter(Boolean).join(" · ") || e.employeeId?.Email || ""}</div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{naira(e.salary ?? e.GROSS)}</TableCell>
                  {splits.map((s) => <TableCell key={s.name} className="text-right tabular-nums text-muted-foreground">{naira((e.components || []).find((c) => c.name === s.name)?.amount)}</TableCell>)}
                  <TableCell className="text-right tabular-nums">{naira(e.pension ?? e.PENSION)}</TableCell>
                  {hasDeductions && (
                    <TableCell className="text-right tabular-nums">
                      <div>{naira(e.deductionsTotal)}</div>
                      {(e.deductions || []).length > 0 && (
                        <div className="text-xs text-muted-foreground">{e.deductions.map((d) => `${d.name}${d.adjusted ? "*" : ""}`).join(", ")}</div>
                      )}
                    </TableCell>
                  )}
                  <TableCell className="text-right font-semibold tabular-nums text-emerald-600">{naira(e.takeHome ?? e.NET_PAYABLE)}</TableCell>
                  <TableCell className="text-xs">
                    {e.payslipSentAt ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" />Sent {moment(e.payslipSentAt).format("D MMM, HH:mm")}</span>
                    ) : e.payslipError ? (
                      <span className="inline-flex items-center gap-1 text-red-600" title={e.payslipError}><XCircle className="h-3.5 w-3.5" />Not sent</span>
                    ) : (
                      <span className="text-muted-foreground">Not sent yet</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-center gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" title="Download payslip (PDF)" onClick={() => download(e)} disabled={busy !== ""}>
                        {busy === `pdf-${e._id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                      </Button>
                      {perms.manage && (
                        <Button variant="ghost" size="icon" className="h-8 w-8" title={e.payslipSentAt ? "Email this payslip again" : "Email this payslip"} onClick={() => send(e)} disabled={busy !== ""}>
                          {busy === `send-${e._id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        </Button>
                      )}
                      {canAdjust && (
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="Change this payslip's deductions" aria-label={`Change ${nameOf(e)}'s deductions`} onClick={() => openEdit(e)} disabled={busy !== ""}>
                          {busy === `edit-${e._id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
                        </Button>
                      )}
                      {perms.manage && isPending && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:text-red-700" title="Remove from payroll" onClick={() => onRemove?.(e)} disabled={busy !== "" || outerBusy}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            {entries.length > 0 && (
              <TableFooter>
                <TableRow className="font-semibold">
                  <TableCell colSpan={2}>Totals ({entries.length})</TableCell>
                  <TableCell className="text-right tabular-nums">{naira(total.salary)}</TableCell>
                  {splits.map((s, i) => <TableCell key={s.name} className="text-right tabular-nums">{naira(total.parts[i])}</TableCell>)}
                  <TableCell className="text-right tabular-nums">{naira(total.pension)}</TableCell>
                  {hasDeductions && <TableCell className="text-right tabular-nums">{naira(total.deductions)}</TableCell>}
                  <TableCell className="text-right tabular-nums text-emerald-600">{naira(total.takeHome)}</TableCell>
                  <TableCell colSpan={2} />
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Each salary is the staff member&apos;s Net salary on their record. To change one, change it on their record and create the payroll again{isPending ? ", or remove the payslip" : ""}.
          {hasDeductions ? " * a deduction changed on that payslip only. Deductions are booked to Pay Roll, the pension to Pension Payable." : ""}
        </p>

        <Dialog open={!!editing} onOpenChange={(o) => !o && busy === "" && setEditing(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Deductions: {editing ? nameOf(editing.entry) : ""}</DialogTitle>
              <DialogDescription>For this payslip only, in ₦. Remove one, change its amount, or add one just for this person (e.g. a staff loan). The pension follows the payroll&apos;s %.</DialogDescription>
            </DialogHeader>
            {editing && (
              <div className="space-y-2">
                {editing.rows.map((r, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input aria-label={`Deduction ${i + 1} name`} value={r.name} maxLength={40} disabled={r.original} onChange={(ev) => setRow(i, { name: ev.target.value })} placeholder="e.g. Staff loan" className="flex-1 text-base sm:text-sm" />
                    <div className="relative w-32 shrink-0">
                      <Input aria-label={`Deduction ${i + 1} amount`} type="number" inputMode="decimal" min="0" step="0.01" value={r.amount} onChange={(ev) => setRow(i, { amount: ev.target.value })} className="pl-6 text-right text-base sm:text-sm" />
                      <span className="pointer-events-none absolute left-2.5 top-2.5 text-xs text-muted-foreground">₦</span>
                    </div>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Remove deduction ${i + 1}`} onClick={() => setEditing((ed) => ({ ...ed, rows: ed.rows.filter((_, j) => j !== i) }))}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" disabled={editing.rows.length >= 15} onClick={() => setEditing((ed) => ({ ...ed, rows: [...ed.rows, { name: "", amount: "", original: false }] }))}>
                  <Plus className="mr-1 h-4 w-4" /> Add a deduction
                </Button>
                <p className={`text-sm ${editTakeHome < 0 ? "text-red-600" : "text-muted-foreground"}`}>Take-home after these: {naira(editTakeHome)}</p>
              </div>
            )}
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setEditing(null)} disabled={busy !== ""}>Cancel</Button>
              <Button onClick={saveEdit} disabled={busy !== "" || editTakeHome < 0} className="gap-2">
                {busy.startsWith("edit-") && <Loader2 className="h-4 w-4 animate-spin" />} Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
