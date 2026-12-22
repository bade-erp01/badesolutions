"use client";

// One appraisal (backend lib/appraisals.js). What can be edited depends on whose turn it is
// (review.can: self | manager | hr | acknowledge, decided by the backend):
//   GET  /api/appraisals/:id
//   PUT  /api/appraisals/:id/self | /manager   { kpis: [{ kpiId, score, comment }], summary, submit? }
//   POST /api/appraisals/:id/return            { note }     reviewer → employee, HR → reviewer
//   POST /api/appraisals/:id/sign-off          { comment }  HR
//   POST /api/appraisals/:id/acknowledge       { comment }  employee

import { useEffect, useMemo, useState } from "react";
import { Loader2, Send, Undo2, CheckCircle2, Save } from "lucide-react";
import api from "@/lib/api";
import { confirm } from "@/lib/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { STAGE, SCORES, selectCls, fmtDay, fmtWhen, score } from "./shared";

const RATINGS = [[4.5, "Outstanding"], [3.5, "Exceeds expectations"], [2.5, "Meets expectations"], [1.5, "Needs improvement"], [0, "Unsatisfactory"]];
const ratingOf = (s) => (s == null ? "" : RATINGS.find(([m]) => s >= m)[1]);
function weighted(kpis, key) {
  if (!kpis.length || kpis.some((k) => !Number.isFinite(Number(k[key])) || k[key] === null || k[key] === "")) return null;
  const w = kpis.reduce((t, k) => t + k.weight, 0);
  return Math.round((kpis.reduce((t, k) => t + Number(k[key]) * k.weight, 0) / w) * 100) / 100;
}

export default function ReviewSheet({ id, onClose }) {
  const [r, setR] = useState(null);
  const [error, setError] = useState("");
  const [kpis, setKpis] = useState([]);
  const [summary, setSummary] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [dirty, setDirty] = useState(false);

  const apply = (d) => {
    setR(d);
    setKpis(d.kpis.map((k) => ({ ...k })));
    setSummary(d.can?.manager ? d.managerSummary || "" : d.can?.self ? d.selfSummary || "" : "");
    setNote("");
    setDirty(false);
  };
  useEffect(() => {
    (async () => {
      const res = await api.get(`/api/appraisals/${id}`);
      if (!res.ok) return setError(res.error || "Couldn't open this appraisal");
      apply(res.data);
    })();
  }, [id]);

  const side = r?.can?.self ? "self" : r?.can?.manager ? "manager" : null;
  const scoreKey = side === "self" ? "selfScore" : "managerScore";
  const commentKey = side === "self" ? "selfComment" : "managerComment";
  const live = useMemo(() => ({ self: weighted(kpis, "selfScore"), manager: weighted(kpis, "managerScore") }), [kpis]);
  const setKpi = (i, field, v) => {
    setKpis((list) => list.map((k, j) => (j === i ? { ...k, [field]: v } : k)));
    setDirty(true);
  };

  const call = async (what, fn, ok) => {
    setBusy(what);
    const res = await fn();
    setBusy("");
    if (!res.ok) return ErrorMessage(res.error || "Something went wrong");
    SuccessToast(ok);
    apply(res.data);
    return res.data;
  };
  const saveSide = (submit) =>
    call(submit ? "submit" : "save", () => api.put(`/api/appraisals/${id}/${side}`, {
      kpis: kpis.map((k) => ({ kpiId: k.kpiId, score: k[scoreKey] === "" || k[scoreKey] == null ? null : Number(k[scoreKey]), comment: k[commentKey] || "" })),
      summary,
      submit,
    }), submit ? (side === "self" ? "Self-review submitted to your manager" : "Review submitted to HR") : "Saved");
  const sendBack = () => {
    if (!note.trim()) return ErrorMessage("Say why it is being sent back");
    return call("return", () => api.post(`/api/appraisals/${id}/return`, { note }), "Sent back");
  };
  const signOff = () => call("sign", () => api.post(`/api/appraisals/${id}/sign-off`, { comment: note }), "Signed off: the employee has been asked to acknowledge it");
  const acknowledge = () => call("ack", () => api.post(`/api/appraisals/${id}/acknowledge`, { comment: note }), "Thank you: appraisal completed");

  const close = async () => {
    if (dirty && !(await confirm({ title: "Close without saving your changes?", confirmText: "Close", cancelText: "Keep editing", danger: true }))) return;
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        {error && <p className="text-sm text-destructive">{error}</p>}
        {!r && !error && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</p>}
        {r && (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                {r.employee.name} · {r.cycleName}
                <Badge variant={STAGE[r.stage]?.variant}>{STAGE[r.stage]?.label}</Badge>
                {r.cycle?.status === "closed" && <Badge variant="outline">Cycle closed</Badge>}
              </DialogTitle>
              <DialogDescription>
                {[r.employee.jobTitle, r.employee.department].filter(Boolean).join(" · ")}{r.employee.jobTitle || r.employee.department ? " · " : ""}
                Reviewer: {r.reviewer.name}
                {r.cycle && ` · ${fmtDay(r.cycle.startDate)} – ${fmtDay(r.cycle.endDate)}`}
              </DialogDescription>
            </DialogHeader>

            {r.cycle && (r.cycle.selfDue || r.cycle.managerDue || r.cycle.hrDue) && (
              <p className="text-xs text-muted-foreground">
                Due: {[r.cycle.selfDue && `self-review ${fmtDay(r.cycle.selfDue)}`, r.cycle.managerDue && `manager review ${fmtDay(r.cycle.managerDue)}`, r.cycle.hrDue && `HR sign-off ${fmtDay(r.cycle.hrDue)}`].filter(Boolean).join(" · ")}
              </p>
            )}
            {r.cycle?.instructions && <p className="whitespace-pre-line rounded-md bg-muted/50 p-3 text-sm">{r.cycle.instructions}</p>}
            {side === "self" && <p className="text-sm text-muted-foreground">Score yourself on each objective (1 = unsatisfactory, 5 = outstanding) and explain why. Save as you go; submit when every objective is scored.</p>}
            {side === "manager" && <p className="text-sm text-muted-foreground">{r.employee.name}&apos;s own scores are shown beside yours. Score each objective, write your overall comment, and submit to HR, or send it back if something is missing.</p>}

            {/* objectives */}
            <div className="space-y-3">
              {kpis.map((k, i) => (
                <div key={String(k.kpiId)} className="rounded-lg border p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-medium">{i + 1}. {k.objective}</p>
                    <span className="text-xs text-muted-foreground">{k.perspective ? `${k.perspective} · ` : ""}weight {k.weight}%</span>
                  </div>
                  {k.description && <p className="mt-1 text-xs text-muted-foreground">{k.description}</p>}
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {/* self */}
                    <div className="space-y-1">
                      <Label className="text-xs">Self-score</Label>
                      {side === "self" ? (
                        <>
                          <select className={selectCls} value={k.selfScore ?? ""} onChange={(e) => setKpi(i, "selfScore", e.target.value === "" ? null : Number(e.target.value))}>
                            <option value="">Choose a score</option>
                            {SCORES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                          </select>
                          <Textarea rows={2} placeholder="What you did, with examples" value={k.selfComment || ""} onChange={(e) => setKpi(i, "selfComment", e.target.value)} />
                        </>
                      ) : (
                        <p className="text-sm"><span className="font-semibold tabular-nums">{k.selfScore ?? "—"}</span>{k.selfComment ? <span className="block whitespace-pre-line text-muted-foreground">{k.selfComment}</span> : null}</p>
                      )}
                    </div>
                    {/* manager */}
                    <div className="space-y-1">
                      <Label className="text-xs">Manager&apos;s score</Label>
                      {side === "manager" ? (
                        <>
                          <select className={selectCls} value={k.managerScore ?? ""} onChange={(e) => setKpi(i, "managerScore", e.target.value === "" ? null : Number(e.target.value))}>
                            <option value="">Choose a score</option>
                            {SCORES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                          </select>
                          <Textarea rows={2} placeholder="Your assessment" value={k.managerComment || ""} onChange={(e) => setKpi(i, "managerComment", e.target.value)} />
                        </>
                      ) : (
                        <p className="text-sm"><span className="font-semibold tabular-nums">{k.managerScore ?? "—"}</span>{k.managerComment ? <span className="block whitespace-pre-line text-muted-foreground">{k.managerComment}</span> : null}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* totals */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Self score</p><p className="text-xl font-bold tabular-nums">{score(side === "self" ? live.self : r.selfScore)}</p></div>
              <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Manager&apos;s score</p><p className="text-xl font-bold tabular-nums">{score(side === "manager" ? live.manager : r.managerScore)}</p><p className="text-xs text-muted-foreground">{ratingOf(side === "manager" ? live.manager : r.managerScore)}</p></div>
              <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Final (after HR sign-off)</p><p className="text-xl font-bold tabular-nums">{score(r.finalScore)}</p><p className="text-xs text-muted-foreground">{r.rating}</p></div>
            </div>

            {/* summaries */}
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <Label>Employee&apos;s summary</Label>
                {side === "self" ? <Textarea rows={3} value={summary} onChange={(e) => { setSummary(e.target.value); setDirty(true); }} placeholder="Your overall view of the period" /> : <p className="whitespace-pre-line text-sm text-muted-foreground">{r.selfSummary || "—"}</p>}
              </div>
              <div className="space-y-1">
                <Label>Manager&apos;s overall comment</Label>
                {side === "manager" ? <Textarea rows={3} value={summary} onChange={(e) => { setSummary(e.target.value); setDirty(true); }} placeholder="Strengths, areas to improve, next steps" /> : <p className="whitespace-pre-line text-sm text-muted-foreground">{r.managerSummary || "—"}</p>}
              </div>
              {(r.hrComment || r.can.hr) && (
                <div className="space-y-1 md:col-span-2">
                  <Label>HR comment</Label>
                  <p className="whitespace-pre-line text-sm text-muted-foreground">{r.hrComment || "—"}</p>
                </div>
              )}
              {r.ack && (
                <div className="space-y-1 md:col-span-2">
                  <Label>Acknowledged {fmtWhen(r.ack.at)}</Label>
                  <p className="whitespace-pre-line text-sm text-muted-foreground">{r.ack.comment || "No comment"}</p>
                </div>
              )}
            </div>

            {/* the action box for whoever's turn it is */}
            {(r.can.manager || r.can.hr || r.can.acknowledge) && (
              <div className="space-y-1">
                <Label htmlFor="appraisal-note">
                  {r.can.acknowledge ? "Your comment (optional)" : r.can.hr ? "HR comment (signing off) or why it goes back to the manager" : "Why it goes back to the employee (only if you send it back)"}
                </Label>
                <Textarea id="appraisal-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
            )}

            {/* history */}
            {r.history?.length > 0 && (
              <details className="text-xs text-muted-foreground">
                <summary className="cursor-pointer">History ({r.history.length})</summary>
                <ul className="mt-2 space-y-1">
                  {r.history.map((h, i) => <li key={i}>{fmtWhen(h.at)}: {h.action} by {h.by?.name}{h.note ? ` · "${h.note}"` : ""}</li>)}
                </ul>
              </details>
            )}

            <DialogFooter className="flex-wrap gap-2">
              <Button variant="outline" onClick={close} disabled={!!busy}>Close</Button>
              {side && (
                <Button variant="secondary" onClick={() => saveSide(false)} disabled={!!busy}>
                  {busy === "save" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}Save draft
                </Button>
              )}
              {r.can.manager && (
                <Button variant="outline" onClick={sendBack} disabled={!!busy}>
                  {busy === "return" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Undo2 className="mr-1 h-4 w-4" />}Send back to employee
                </Button>
              )}
              {side && (
                <Button onClick={async () => { if (await confirm(side === "self" ? { title: "Submit your self-review?", text: "You can't change it after this unless your manager sends it back.", confirmText: "Submit" } : { title: "Submit your review to HR?", confirmText: "Submit" })) saveSide(true); }} disabled={!!busy}>
                  {busy === "submit" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}{side === "self" ? "Submit self-review" : "Submit to HR"}
                </Button>
              )}
              {r.can.hr && (
                <>
                  <Button variant="outline" onClick={sendBack} disabled={!!busy}>
                    {busy === "return" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Undo2 className="mr-1 h-4 w-4" />}Send back to manager
                  </Button>
                  <Button onClick={async () => { if (await confirm({ title: `Sign off with a final score of ${score(r.managerScore)}?`, confirmText: "Sign off" })) signOff(); }} disabled={!!busy}>
                    {busy === "sign" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1 h-4 w-4" />}Sign off
                  </Button>
                </>
              )}
              {r.can.acknowledge && (
                <Button onClick={acknowledge} disabled={!!busy}>
                  {busy === "ack" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1 h-4 w-4" />}Acknowledge
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
