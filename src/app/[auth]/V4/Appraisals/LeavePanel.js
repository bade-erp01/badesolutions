"use client";

// Staff leave (backend lib/leave.js), part of the Human Resources app.
//   GET  /api/leave                { types, usesDays, balance, eligible, approver, hr, mine, toDecide }
//   POST /api/leave                { type, startDate, endDate, reason }
//   POST /api/leave/:id/approve    { note? }  /decline { note }  /cancel { note? }

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Plane } from "lucide-react";
import api from "@/lib/api";
import { confirm } from "@/lib/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { selectCls, fmtDay, newKey } from "./shared";

const STATUS = {
  pending: ["Waiting for approval", "outline"],
  approved: ["Approved", "default"],
  declined: ["Declined", "destructive"],
  cancelled: ["Cancelled", "secondary"],
};

/** Working days (Mon–Fri) from start to end, both included (the backend counts the same way). */
function workingDays(start, end) {
  if (!start || !end || end < start) return 0;
  let n = 0;
  for (let t = new Date(`${start}T00:00:00Z`).getTime(), e = new Date(`${end}T00:00:00Z`).getTime(); t <= e && n < 400; t += 86400000) {
    const wd = new Date(t).getUTCDay();
    if (wd !== 0 && wd !== 6) n += 1;
  }
  return n;
}

export default function LeavePanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ type: "Annual Leave", startDate: "", endDate: "", reason: "" });
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState("");
  const [key, setKey] = useState(newKey);

  const load = useCallback(async () => {
    const r = await api.get("/api/leave");
    if (!r.ok) return setError(r.error || "Couldn't load leave");
    setError("");
    setData(r.data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const days = useMemo(() => workingDays(form.startDate, form.endDate), [form.startDate, form.endDate]);
  const usesDays = data?.usesDays?.includes(form.type);

  const submit = async (e) => {
    e.preventDefault();
    setBusy("request");
    const r = await api.post("/api/leave", form, { headers: { "Idempotency-Key": key } });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.error || "Couldn't send the request");
    SuccessToast("Leave requested: your approver has been told");
    setForm({ type: "Annual Leave", startDate: "", endDate: "", reason: "" });
    setKey(newKey());
    load();
  };
  const act = async (l, action) => {
    const note = notes[l._id] || "";
    if (action === "decline" && !note.trim()) return ErrorMessage("Say why it is declined");
    if (action === "cancel" && !(await confirm({ title: "Cancel this leave?", confirmText: "Cancel leave", cancelText: "Keep it", danger: true }))) return;
    setBusy(`${action}-${l._id}`);
    const r = await api.post(`/api/leave/${l._id}/${action}`, { note });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.error || "Something went wrong");
    SuccessToast(action === "approve" ? "Approved: the employee has been told" : action === "decline" ? "Declined: the employee has been told" : "Cancelled");
    load();
  };

  if (error) return <p className="p-4 text-sm text-destructive">{error}</p>;
  if (!data) return <p className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</p>;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Plane className="h-4 w-4" />Request leave</CardTitle>
            <CardDescription>You have <b>{data.balance}</b> leave day{data.balance === 1 ? "" : "s"} left. Annual and casual leave use them; other types are recorded without using them.</CardDescription>
          </CardHeader>
          <CardContent>
            {!data.eligible ? (
              <p className="text-sm text-muted-foreground">You can&apos;t request leave yet. Ask HR to turn on leave requests for you (Settings → Users → your work information).</p>
            ) : (
              <form onSubmit={submit} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="lv-type">Type</Label>
                  <select id="lv-type" className={selectCls} value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
                    {data.types.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1"><Label htmlFor="lv-from">First day</Label><Input id="lv-from" type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} /></div>
                  <div className="space-y-1"><Label htmlFor="lv-to">Last day</Label><Input id="lv-to" type="date" value={form.endDate} min={form.startDate || undefined} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} /></div>
                </div>
                {days > 0 && (
                  <p className={`text-xs ${usesDays && days > data.balance ? "text-destructive" : "text-muted-foreground"}`}>
                    {days} working day{days === 1 ? "" : "s"}{usesDays ? ` of your ${data.balance}` : ""}
                  </p>
                )}
                <div className="space-y-1"><Label htmlFor="lv-reason">Reason</Label><Textarea id="lv-reason" rows={3} maxLength={1000} value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} /></div>
                <Button type="submit" className="w-full" disabled={busy === "request" || !days || (usesDays && days > data.balance)}>
                  {busy === "request" && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Send request
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">My leave</CardTitle></CardHeader>
          <CardContent>
            {!data.mine.length ? <p className="py-6 text-center text-sm text-muted-foreground">No leave requested yet.</p> : (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Dates</TableHead><TableHead className="text-right">Days</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
                  <TableBody>
                    {data.mine.map((l) => (
                      <TableRow key={l._id}>
                        <TableCell>{l.type}</TableCell>
                        <TableCell className="whitespace-nowrap text-sm">{fmtDay(l.startDate)} – {fmtDay(l.endDate)}</TableCell>
                        <TableCell className="text-right tabular-nums">{l.days}</TableCell>
                        <TableCell>
                          <Badge variant={STATUS[l.status]?.[1]}>{STATUS[l.status]?.[0] || l.status}</Badge>
                          {l.note && <span className="mt-1 block text-xs text-muted-foreground">{l.note}</span>}
                        </TableCell>
                        <TableCell className="text-right">
                          {l.status === "pending" && <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => act(l, "cancel")}>Cancel</Button>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {data.approver && (
        <Card>
          <CardHeader><CardTitle className="text-base">Waiting for your decision ({data.toDecide.length})</CardTitle><CardDescription>Approving takes the days from the employee&apos;s leave days (annual and casual leave), only if enough are left.</CardDescription></CardHeader>
          <CardContent>
            {!data.toDecide.length ? <p className="py-6 text-center text-sm text-muted-foreground">Nothing to decide.</p> : (
              <div className="space-y-3">
                {data.toDecide.map((l) => (
                  <div key={l._id} className="flex flex-col gap-3 rounded-lg border p-3 lg:flex-row lg:items-end">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{l.employee.name} · {l.type}</p>
                      <p className="text-sm text-muted-foreground">{fmtDay(l.startDate)} – {fmtDay(l.endDate)} · {l.days} working day{l.days === 1 ? "" : "s"}{l.usesDays ? " (uses leave days)" : ""}</p>
                      <p className="mt-1 whitespace-pre-line text-sm">{l.reason}</p>
                    </div>
                    <Input className="lg:w-64" placeholder="Note (required to decline)" value={notes[l._id] || ""} onChange={(e) => setNotes((n) => ({ ...n, [l._id]: e.target.value }))} />
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" disabled={!!busy} onClick={() => act(l, "decline")}>{busy === `decline-${l._id}` && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Decline</Button>
                      <Button size="sm" disabled={!!busy} onClick={() => act(l, "approve")}>{busy === `approve-${l._id}` && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Approve</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
