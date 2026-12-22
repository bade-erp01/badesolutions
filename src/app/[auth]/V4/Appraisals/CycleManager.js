"use client";

// HR: appraisal cycles (backend lib/appraisals.js).
//   GET    /api/appraisals/cycles            list with progress
//   POST   /api/appraisals/cycles            create (draft)
//   GET    /api/appraisals/cycles/:id        cycle + every participant's progress + results
//   PATCH  /api/appraisals/cycles/:id        change (KPIs and period only while a draft)
//   PUT    /api/appraisals/cycles/:id/participants   draft: [{ employeeId, reviewerId }]
//   POST   /api/appraisals/cycles/:id/participants   open: one more
//   POST   /api/appraisals/cycles/:id/open | /close,  DELETE /api/appraisals/cycles/:id (draft)
//   PATCH  /api/appraisals/:id/reviewer,  DELETE /api/appraisals/:id   (a participant of an open cycle)
//   GET    /api/appraisals/people            active staff for the pickers

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, Loader2, Plus, Trash2, Users } from "lucide-react";
import api from "@/lib/api";
import { confirm } from "@/lib/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { CYCLE_STATUS, STAGE, selectCls, fmtDay, score, newKey, downloadCsv } from "./shared";

const emptyKpi = () => ({ objective: "", perspective: "", description: "", weight: "" });
const BLANK = { name: "", startDate: "", endDate: "", selfDue: "", managerDue: "", hrDue: "", instructions: "", kpis: [emptyKpi()] };

// ── create / edit a cycle ─────────────────────────────────────────────────────────────────
function CycleForm({ cycle, onClose, onSaved }) {
  const draft = !cycle || cycle.status === "draft";
  const [f, setF] = useState(() => (cycle ? { ...BLANK, ...cycle, kpis: (cycle.kpis || []).map((k) => ({ ...k })) } : BLANK));
  const [busy, setBusy] = useState(false);
  const [key] = useState(newKey);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const setKpi = (i, k, v) => setF((x) => ({ ...x, kpis: x.kpis.map((kp, j) => (j === i ? { ...kp, [k]: v } : kp)) }));
  const total = f.kpis.reduce((t, k) => t + (Number(k.weight) || 0), 0);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const body = {
      name: f.name, startDate: f.startDate, endDate: f.endDate, selfDue: f.selfDue, managerDue: f.managerDue, hrDue: f.hrDue, instructions: f.instructions,
      ...(draft ? { kpis: f.kpis.map((k) => ({ _id: k._id, objective: k.objective, perspective: k.perspective, description: k.description, weight: Number(k.weight) })) } : {}),
    };
    const r = cycle ? await api.patch(`/api/appraisals/cycles/${cycle._id}`, body) : await api.post("/api/appraisals/cycles", body, { headers: { "Idempotency-Key": key } });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.error || "Couldn't save the cycle");
    SuccessToast(cycle ? "Cycle saved" : "Cycle created: now choose the participants");
    onSaved(r.data);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <form onSubmit={save} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{cycle ? `Edit ${cycle.name}` : "New appraisal cycle"}</DialogTitle>
            <DialogDescription>{draft ? "The objectives everyone in the cycle is scored on. Weights must add up to 100." : "The cycle is open: only the name, instructions and due dates can change."}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2"><Label htmlFor="cy-name">Name</Label><Input id="cy-name" value={f.name} onChange={set("name")} placeholder='e.g. "Q4 2026" or "2026 annual"' maxLength={120} /></div>
            <div className="space-y-1"><Label htmlFor="cy-start">Period from</Label><Input id="cy-start" type="date" value={f.startDate} onChange={set("startDate")} disabled={!draft} /></div>
            <div className="space-y-1"><Label htmlFor="cy-end">to</Label><Input id="cy-end" type="date" value={f.endDate} onChange={set("endDate")} disabled={!draft} /></div>
            <div className="space-y-1"><Label htmlFor="cy-sd">Self-review due</Label><Input id="cy-sd" type="date" value={f.selfDue} onChange={set("selfDue")} /></div>
            <div className="space-y-1"><Label htmlFor="cy-md">Manager review due</Label><Input id="cy-md" type="date" value={f.managerDue} onChange={set("managerDue")} /></div>
            <div className="space-y-1"><Label htmlFor="cy-hd">HR sign-off due</Label><Input id="cy-hd" type="date" value={f.hrDue} onChange={set("hrDue")} /></div>
            <div className="space-y-1 sm:col-span-2"><Label htmlFor="cy-ins">Instructions for staff (optional)</Label><Textarea id="cy-ins" rows={2} value={f.instructions} onChange={set("instructions")} maxLength={2000} /></div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Objectives (KPIs)</Label>
              <span className={`text-sm tabular-nums ${total === 100 ? "text-emerald-600" : "text-amber-600"}`}>Weights: {total} / 100</span>
            </div>
            {f.kpis.map((k, i) => (
              <div key={k._id || i} className="grid gap-2 rounded-md border p-3 sm:grid-cols-12">
                <Input className="sm:col-span-6" placeholder="Objective, e.g. Hit the monthly sales target" value={k.objective} onChange={(e) => setKpi(i, "objective", e.target.value)} disabled={!draft} maxLength={300} />
                <Input className="sm:col-span-3" placeholder="Perspective (optional)" value={k.perspective} onChange={(e) => setKpi(i, "perspective", e.target.value)} disabled={!draft} maxLength={60} />
                <Input className="sm:col-span-2" type="number" min={1} max={100} placeholder="Weight %" value={k.weight} onChange={(e) => setKpi(i, "weight", e.target.value)} disabled={!draft} />
                <Button type="button" variant="ghost" size="icon" className="sm:col-span-1" disabled={!draft || f.kpis.length === 1} onClick={() => setF((x) => ({ ...x, kpis: x.kpis.filter((_, j) => j !== i) }))} aria-label="Remove objective"><Trash2 className="h-4 w-4" /></Button>
                <Input className="sm:col-span-12" placeholder="How it is measured (optional)" value={k.description} onChange={(e) => setKpi(i, "description", e.target.value)} disabled={!draft} maxLength={1000} />
              </div>
            ))}
            {draft && <Button type="button" variant="outline" size="sm" onClick={() => setF((x) => ({ ...x, kpis: [...x.kpis, emptyKpi()] }))} disabled={f.kpis.length >= 30}><Plus className="mr-1 h-4 w-4" />Add objective</Button>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}{cycle ? "Save" : "Create cycle"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── participants of a draft ───────────────────────────────────────────────────────────────
function ParticipantsEditor({ cycle, people, onSaved }) {
  const [rows, setRows] = useState(() => (cycle.participants || []).map((p) => ({ employeeId: p.employeeId, reviewerId: p.reviewerId })));
  const [dept, setDept] = useState("");
  const [busy, setBusy] = useState(false);
  const departments = useMemo(() => [...new Set(people.map((p) => p.department).filter(Boolean))].sort(), [people]);
  const used = new Set(rows.map((r) => r.employeeId));
  const set = (i, k, v) => setRows((list) => list.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const addMany = () => {
    const add = people.filter((p) => !used.has(p.id) && (!dept || p.department === dept)).map((p) => ({ employeeId: p.id, reviewerId: "" }));
    if (!add.length) return ErrorMessage("Everyone there is already in the list");
    setRows((list) => [...list, ...add]);
  };
  const save = async () => {
    const missing = rows.filter((r) => !r.employeeId || !r.reviewerId).length;
    if (missing) return ErrorMessage(`Choose the person and their reviewer on every row (${missing} incomplete)`);
    setBusy(true);
    const r = await api.put(`/api/appraisals/cycles/${cycle._id}/participants`, { participants: rows });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.error || "Couldn't save the participants");
    SuccessToast(`${rows.length} participant${rows.length === 1 ? "" : "s"} saved`);
    onSaved();
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Participants</CardTitle>
        <CardDescription>Everyone being appraised, each with the manager who reviews them. Save, then open the cycle.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Add everyone in</Label>
            <select className={`${selectCls} w-56`} value={dept} onChange={(e) => setDept(e.target.value)}>
              <option value="">All departments</option>
              {departments.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addMany}><Users className="mr-1 h-4 w-4" />Add</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setRows((l) => [...l, { employeeId: "", reviewerId: "" }])}><Plus className="mr-1 h-4 w-4" />Add one</Button>
        </div>
        {rows.length > 0 && (
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader><TableRow><TableHead>Employee</TableHead><TableHead>Reviewed by</TableHead><TableHead className="w-10" /></TableRow></TableHeader>
              <TableBody>
                {rows.map((r, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <select className={selectCls} value={r.employeeId} onChange={(e) => set(i, "employeeId", e.target.value)}>
                        <option value="">Choose…</option>
                        {people.filter((p) => p.id === r.employeeId || !used.has(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}{p.department ? ` (${p.department})` : ""}</option>)}
                      </select>
                    </TableCell>
                    <TableCell>
                      <select className={selectCls} value={r.reviewerId} onChange={(e) => set(i, "reviewerId", e.target.value)}>
                        <option value="">Choose…</option>
                        {people.filter((p) => p.id !== r.employeeId).map((p) => <option key={p.id} value={p.id}>{p.name}{p.jobTitle ? ` · ${p.jobTitle}` : ""}</option>)}
                      </select>
                    </TableCell>
                    <TableCell><Button type="button" variant="ghost" size="icon" onClick={() => setRows((l) => l.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 className="h-4 w-4" /></Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <div className="flex justify-end">
          <Button onClick={save} disabled={busy}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Save participants ({rows.length})</Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ── one cycle ─────────────────────────────────────────────────────────────────────────────
function CycleDetail({ id, people, onBack, onOpenReview }) {
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState("");
  const [add, setAdd] = useState({ employeeId: "", reviewerId: "" });
  const [reassign, setReassign] = useState(null); // review row
  const load = useCallback(async () => {
    const r = await api.get(`/api/appraisals/cycles/${id}`);
    if (!r.ok) return ErrorMessage(r.error || "Couldn't load the cycle");
    setData(r.data);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const act = async (what, fn, ok, { reload = true } = {}) => {
    setBusy(what);
    const r = await fn();
    setBusy("");
    if (!r.ok) {
      ErrorMessage(r.error || "Something went wrong");
      return null;
    }
    SuccessToast(ok);
    if (reload) load();
    return r.data;
  };
  if (!data) return <p className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</p>;
  const c = data.cycle;
  const s = data.summary;
  const inCycle = new Set(data.reviews.map((r) => r.employee.id));

  const exportCsv = () => downloadCsv(`${c.name} appraisals.csv`, [
    ["Employee", "Department", "Reviewer", "Step", "Self score", "Manager score", "Final score", "Rating"],
    ...data.reviews.map((r) => [r.employee.name, r.employee.department || "", r.reviewer.name, STAGE[r.stage]?.label || r.stage, r.selfScore ?? "", r.managerScore ?? "", r.finalScore ?? "", r.rating || ""]),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="mr-1 h-4 w-4" />All cycles</Button>
          <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold">{c.name}<Badge variant={CYCLE_STATUS[c.status]?.variant}>{CYCLE_STATUS[c.status]?.label}</Badge></h2>
          <p className="text-sm text-muted-foreground">
            {fmtDay(c.startDate)} – {fmtDay(c.endDate)}
            {[c.selfDue && ` · self-review by ${fmtDay(c.selfDue)}`, c.managerDue && ` · manager by ${fmtDay(c.managerDue)}`, c.hrDue && ` · HR by ${fmtDay(c.hrDue)}`].filter(Boolean).join("")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {c.status !== "closed" && <Button variant="outline" size="sm" onClick={() => setEditing(true)}>Edit</Button>}
          {c.status === "draft" && (
            <>
              <Button variant="ghost" size="sm" className="text-destructive" disabled={!!busy} onClick={async () => { if (await confirm({ title: "Delete this draft?", confirmText: "Delete", danger: true })) act("delete", () => api.del(`/api/appraisals/cycles/${c._id}`), "Draft deleted", { reload: false }).then((d) => d && onBack()); }}>Delete draft</Button>
              <Button size="sm" disabled={!!busy || !(c.participants || []).length} onClick={async () => { if (await confirm({ title: `Open ${c.name}?`, text: `Each of the ${(c.participants || []).length} participants gets their appraisal and is told to do their self-review. The objectives can't change after this.`, confirmText: "Open cycle" })) act("open", () => api.post(`/api/appraisals/cycles/${c._id}/open`, {}, { headers: { "Idempotency-Key": newKey() } }), "Cycle opened: everyone has been told"); }}>
                {busy === "open" && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Open cycle
              </Button>
            </>
          )}
          {c.status === "open" && <Button variant="outline" size="sm" disabled={!!busy} onClick={async () => { if (await confirm({ title: `Close ${c.name}?`, text: "Appraisals not finished stay as they are and can't be changed any more.", confirmText: "Close cycle" })) act("close", () => api.post(`/api/appraisals/cycles/${c._id}/close`, {}), "Cycle closed"); }}>Close cycle</Button>}
          {data.reviews.length > 0 && <Button variant="outline" size="sm" onClick={exportCsv}><Download className="mr-1 h-4 w-4" />Export CSV</Button>}
        </div>
      </div>

      {/* objectives */}
      <Card>
        <CardHeader><CardTitle className="text-base">Objectives</CardTitle></CardHeader>
        <CardContent>
          <ul className="space-y-1 text-sm">
            {(c.kpis || []).map((k) => {
              const o = (s.objectives || []).find((x) => String(x.kpiId) === String(k._id));
              return <li key={String(k._id)} className="flex justify-between gap-3"><span>{k.objective}{k.perspective ? <span className="text-muted-foreground"> · {k.perspective}</span> : null}</span><span className="tabular-nums text-muted-foreground">{k.weight}%{o && o.average != null ? ` · avg ${score(o.average)}` : ""}</span></li>;
            })}
          </ul>
        </CardContent>
      </Card>

      {c.status === "draft" ? (
        <ParticipantsEditor cycle={c} people={people} onSaved={load} />
      ) : (
        <>
          {/* results */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Participants</p><p className="text-xl font-bold">{s.participants}</p></div>
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Signed off</p><p className="text-xl font-bold">{(s.byStage.acknowledge || 0) + (s.byStage.done || 0)}</p><p className="text-xs text-muted-foreground">{s.byStage.done || 0} acknowledged</p></div>
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Average final score</p><p className="text-xl font-bold tabular-nums">{score(s.average)}</p></div>
            <div className="rounded-lg border p-3 text-xs">
              <p className="text-muted-foreground">Still to do</p>
              <p>{s.byStage.self || 0} self-review · {s.byStage.manager || 0} manager · {s.byStage.hr || 0} HR</p>
            </div>
          </div>
          {(s.departments.length > 0 || Object.values(s.ratings).some(Boolean)) && (
            <div className="grid gap-3 md:grid-cols-2">
              <Card><CardHeader><CardTitle className="text-sm">Ratings</CardTitle></CardHeader><CardContent className="space-y-1 text-sm">{Object.entries(s.ratings).map(([k, v]) => <div key={k} className="flex justify-between"><span>{k}</span><span className="tabular-nums">{v}</span></div>)}</CardContent></Card>
              <Card><CardHeader><CardTitle className="text-sm">By department</CardTitle></CardHeader><CardContent className="space-y-1 text-sm">{s.departments.map((x) => <div key={x.department} className="flex justify-between"><span>{x.department}</span><span className="tabular-nums">{score(x.average)} ({x.count})</span></div>)}</CardContent></Card>
            </div>
          )}

          {/* participants */}
          <Card>
            <CardHeader><CardTitle className="text-base">Participants</CardTitle><CardDescription>Open an appraisal to read it. You can change a reviewer or take someone out until it is signed off.</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader><TableRow><TableHead>Employee</TableHead><TableHead>Reviewer</TableHead><TableHead>Step</TableHead><TableHead className="text-right">Score</TableHead><TableHead /></TableRow></TableHeader>
                  <TableBody>
                    {data.reviews.map((r) => (
                      <TableRow key={r._id}>
                        <TableCell><button type="button" className="text-left font-medium hover:underline" onClick={() => onOpenReview(r._id)}>{r.employee.name}</button><span className="block text-xs text-muted-foreground">{r.employee.department}</span></TableCell>
                        <TableCell>{r.reviewer.name}</TableCell>
                        <TableCell><Badge variant={STAGE[r.stage]?.variant}>{STAGE[r.stage]?.label}</Badge></TableCell>
                        <TableCell className="text-right tabular-nums">{r.finalScore != null ? `${score(r.finalScore)} · ${r.rating}` : r.managerScore != null ? score(r.managerScore) : "—"}</TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          {c.status === "open" && !["acknowledge", "done"].includes(r.stage) && (
                            <>
                              <Button variant="ghost" size="sm" onClick={() => setReassign({ ...r, reviewerId: r.reviewer.id })}>Reviewer</Button>
                              <Button variant="ghost" size="sm" className="text-destructive" onClick={async () => { if (await confirm({ title: `Take ${r.employee.name} out of ${c.name}?`, text: "Their appraisal is deleted.", confirmText: "Remove", danger: true })) act(`rm-${r._id}`, () => api.del(`/api/appraisals/${r._id}`), "Removed"); }}>Remove</Button>
                            </>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {c.status === "open" && (
                <div className="flex flex-wrap items-end gap-2 rounded-md border p-3">
                  <div className="min-w-48 flex-1 space-y-1">
                    <Label className="text-xs">Add someone</Label>
                    <select className={selectCls} value={add.employeeId} onChange={(e) => setAdd((x) => ({ ...x, employeeId: e.target.value }))}>
                      <option value="">Choose…</option>
                      {people.filter((p) => !inCycle.has(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}{p.department ? ` (${p.department})` : ""}</option>)}
                    </select>
                  </div>
                  <div className="min-w-48 flex-1 space-y-1">
                    <Label className="text-xs">Reviewed by</Label>
                    <select className={selectCls} value={add.reviewerId} onChange={(e) => setAdd((x) => ({ ...x, reviewerId: e.target.value }))}>
                      <option value="">Choose…</option>
                      {people.filter((p) => p.id !== add.employeeId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  <Button size="sm" disabled={!!busy || !add.employeeId || !add.reviewerId} onClick={() => act("add", () => api.post(`/api/appraisals/cycles/${c._id}/participants`, add, { headers: { "Idempotency-Key": newKey() } }), "Added: they have been told").then((d) => d && setAdd({ employeeId: "", reviewerId: "" }))}>
                    {busy === "add" && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Add
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {editing && <CycleForm cycle={c} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />}
      {reassign && (
        <Dialog open onOpenChange={(o) => !o && setReassign(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader><DialogTitle>Reviewer for {reassign.employee.name}</DialogTitle><DialogDescription>The new reviewer is told if it&apos;s their turn.</DialogDescription></DialogHeader>
            <select className={selectCls} value={reassign.reviewerId} onChange={(e) => setReassign((x) => ({ ...x, reviewerId: e.target.value }))}>
              {people.filter((p) => p.id !== reassign.employee.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <DialogFooter>
              <Button variant="outline" onClick={() => setReassign(null)}>Cancel</Button>
              <Button disabled={!!busy || reassign.reviewerId === reassign.reviewer.id} onClick={() => act("reassign", () => api.patch(`/api/appraisals/${reassign._id}/reviewer`, { reviewerId: reassign.reviewerId }), "Reviewer changed").then((d) => d && setReassign(null))}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// ── the list ──────────────────────────────────────────────────────────────────────────────
export default function CycleManager({ onOpenReview }) {
  const [cycles, setCycles] = useState(null);
  const [people, setPeople] = useState([]);
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState(null);
  const load = useCallback(async () => {
    const [c, p] = await Promise.all([api.get("/api/appraisals/cycles"), api.get("/api/appraisals/people")]);
    if (!c.ok) return ErrorMessage(c.error || "Couldn't load the cycles");
    setCycles(c.data);
    if (p.ok) setPeople(p.data);
  }, []);
  useEffect(() => { load(); }, [load]);

  if (selected) return <CycleDetail id={selected} people={people} onOpenReview={onOpenReview} onBack={() => { setSelected(null); load(); }} />;
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div><CardTitle className="text-base">Appraisal cycles</CardTitle><CardDescription>Set up a cycle, choose who is in it and who reviews them, then open it.</CardDescription></div>
        <Button size="sm" onClick={() => setCreating(true)}><Plus className="mr-1 h-4 w-4" />New cycle</Button>
      </CardHeader>
      <CardContent>
        {!cycles ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</p>
          : !cycles.length ? <p className="py-8 text-center text-sm text-muted-foreground">No cycles yet. Create the first one.</p>
            : (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader><TableRow><TableHead>Cycle</TableHead><TableHead>Period</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Progress</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {cycles.map((c) => (
                      <TableRow key={c._id} className="cursor-pointer" onClick={() => setSelected(c._id)}>
                        <TableCell className="font-medium">{c.name}</TableCell>
                        <TableCell className="text-sm">{fmtDay(c.startDate)} – {fmtDay(c.endDate)}</TableCell>
                        <TableCell><Badge variant={CYCLE_STATUS[c.status]?.variant}>{CYCLE_STATUS[c.status]?.label}</Badge></TableCell>
                        <TableCell className="text-right tabular-nums text-sm">{c.status === "draft" ? `${c.participants} chosen` : `${c.progress.done} / ${c.progress.total} signed off`}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
      </CardContent>
      {creating && <CycleForm onClose={() => setCreating(false)} onSaved={(c) => { setCreating(false); load(); setSelected(c._id); }} />}
    </Card>
  );
}
