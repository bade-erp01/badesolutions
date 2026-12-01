"use client";

// One candidate: details, CV, screening answers (and any requirement they missed), cover note,
// stage (move / reject with an optional email), notes and history.
//   GET  /api/recruitment/applications/:id
//   GET  /api/recruitment/applications/:id/cv
//   POST /api/recruitment/applications/:id/move    { from, to }
//   POST /api/recruitment/applications/:id/reject  { from, reason, sendEmail }
//   POST /api/recruitment/applications/:id/notes   { text }

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CalendarPlus, Download, Loader2, Mail, Phone, Sparkles } from "lucide-react";
import moment from "moment";
import api, { API_URL } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { selectCls } from "./shared";
import ScheduleDialog from "./ScheduleDialog";
import OfferPanel from "./OfferPanel";
import InterviewSheet, { IV_STATUS, lagosWhen } from "./InterviewSheet";

const when = (d) => (d ? moment(d).format("D MMM YYYY, HH:mm") : "");

export default function CandidateSheet({ id, onClose, onChanged }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [scheduling, setScheduling] = useState(false);
  const [openIv, setOpenIv] = useState(null);

  const load = useCallback(async () => {
    const r = await api.get(`/api/recruitment/applications/${id}`);
    if (!r.ok) return setError(r.data?.error || r.error || "Couldn't load this candidate");
    setError("");
    setData(r.data);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const act = async (label, call, ok) => {
    setBusy(label);
    const r = await call();
    setBusy("");
    if (!r.ok) { ErrorMessage(r.data?.error || r.error || "Not done"); load(); return null; }
    if (ok) SuccessToast(typeof ok === "function" ? ok(r.data) : ok);
    load();
    onChanged && onChanged();
    return r.data;
  };

  const downloadCv = async () => {
    setBusy("cv");
    try {
      const res = await fetch(`${API_URL}/api/recruitment/applications/${id}/cv`, { credentials: "include" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "The CV couldn't be opened");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = data.application.cv?.name || "cv";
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

  const a = data?.application;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {error ? <p className="p-4 text-sm text-destructive">{error}</p> : !a ? <div className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div> : (
          <div className="space-y-6 pb-8">
            <SheetHeader>
              <SheetTitle className="text-xl">{a.name}</SheetTitle>
              <SheetDescription>{data.job.title} · applied {when(a.appliedAt)}{a.source ? ` · ${a.source}` : ""}</SheetDescription>
            </SheetHeader>

            <div className="space-y-1 text-sm">
              <a href={`mailto:${a.email}`} className="flex items-center gap-2 hover:underline"><Mail className="h-4 w-4 text-muted-foreground" />{a.email}</a>
              <a href={`tel:${a.phone}`} className="flex items-center gap-2 hover:underline"><Phone className="h-4 w-4 text-muted-foreground" />{a.phone}</a>
              {a.location && <p className="text-muted-foreground">{a.location}</p>}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {a.cv ? <Button variant="outline" size="sm" onClick={downloadCv} disabled={!!busy}>{busy === "cv" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}CV ({a.cv.name})</Button> : <span className="text-sm text-muted-foreground">No CV</span>}
            </div>

            {/* stage (HR and the hiring manager; panel members only see it) */}
            {!data.canManage ? (
              <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">You&apos;re on this candidate&apos;s interview panel: you can see their CV, answers and notes, add notes and fill in your scorecard.</p>
            ) : (
            <div className="space-y-2 rounded-md border p-3">
              <p className="text-sm font-medium">Stage</p>
              {["rejected", "withdrawn"].includes(a.stage) ? (
                <div className="space-y-2 text-sm">
                  <Badge variant="secondary">{a.stage === "rejected" ? "Rejected" : "Withdrawn by the candidate"}</Badge>
                  {a.rejection && <p className="text-muted-foreground">By {a.rejection.by} on {when(a.rejection.at)}{a.rejection.reason ? `: ${a.rejection.reason}` : ""}{a.rejection.emailed ? " · emailed" : ""}</p>}
                  {data.hr && (
                    <select className={selectCls} value="" onChange={(e) => e.target.value && act("move", () => api.post(`/api/recruitment/applications/${id}/move`, { from: a.stage, to: e.target.value }), "Candidate brought back")}>
                      <option value="">Bring back to…</option>
                      {data.stages.filter((s) => s.id !== "rejected").map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <select className={`${selectCls} max-w-[14rem]`} value={a.stage} disabled={!!busy} onChange={(e) => act("move", () => api.post(`/api/recruitment/applications/${id}/move`, { from: a.stage, to: e.target.value }), "Moved")}>
                    {data.stages.filter((s) => s.id !== "rejected").map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                  {a.stage !== "hired" && !rejecting && <Button variant="outline" className="border-red-300 text-red-700 hover:bg-red-50" onClick={() => setRejecting(true)}>Reject</Button>}
                </div>
              )}
              {rejecting && (
                <div className="space-y-3 border-t pt-3">
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (kept in your records, not sent)" maxLength={300} />
                  <label className="flex items-center gap-2 text-sm"><Switch checked={sendEmail} onCheckedChange={setSendEmail} />Email {a.name.split(" ")[0]} a polite &quot;not this time&quot; message</label>
                  <div className="flex gap-2">
                    <Button variant="destructive" disabled={!!busy} onClick={async () => { const d = await act("reject", () => api.post(`/api/recruitment/applications/${id}/reject`, { from: a.stage, reason, sendEmail }), (r) => (r.emailed ? "Rejected and emailed" : sendEmail ? "Rejected (the email couldn't be sent)" : "Rejected")); if (d) setRejecting(false); }}>
                      {busy === "reject" && <Loader2 className="h-4 w-4 animate-spin" />}Reject
                    </Button>
                    <Button variant="ghost" onClick={() => setRejecting(false)}>Cancel</Button>
                  </div>
                </div>
              )}
            </div>
            )}

            {/* interviews */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Interviews</p>
                {data.canManage && !["rejected", "withdrawn", "hired"].includes(a.stage) && (
                  <Button size="sm" variant="outline" onClick={() => setScheduling(true)}><CalendarPlus className="h-4 w-4" />Arrange interview</Button>
                )}
              </div>
              {data.interviews.length === 0 ? <p className="text-sm text-muted-foreground">None yet.</p> : data.interviews.map((iv) => (
                <button key={iv._id} type="button" onClick={() => setOpenIv(iv._id)} className="flex w-full items-center justify-between gap-2 rounded-md border p-2 text-left text-sm hover:border-primary">
                  <span>
                    <b>{iv.round}</b> · {iv.modeLabel}
                    <span className="block text-xs text-muted-foreground">{iv.startAt ? `${lagosWhen(iv.startAt)} (Lagos)` : "the candidate is choosing a time"} · {iv.panel.map((p) => p.name).join(", ")}</span>
                  </span>
                  <span className="text-right">
                    <Badge variant={IV_STATUS[iv.status]?.variant}>{IV_STATUS[iv.status]?.label}</Badge>
                    <span className="block text-xs text-muted-foreground">{iv.submitted}/{iv.panel.length} scorecards{iv.mine && !iv.scored && iv.status !== "cancelled" ? " · yours to do" : ""}</span>
                  </span>
                </button>
              ))}
            </section>

            {/* offer, onboarding, hire (HR and the hiring manager) */}
            {data.canManage && <OfferPanel data={data} applicationId={id} onChanged={() => { load(); onChanged && onChanged(); }} />}

            {/* AI summary (Reg AI) */}
            {data.aiAvailable && (
              <section className="space-y-2 rounded-md border border-violet-200 bg-violet-50/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-sm font-medium"><Sparkles className="h-4 w-4 text-violet-600" />Reg AI CV summary</p>
                  {a.cv && (
                    <Button size="sm" variant="outline" disabled={!!busy} onClick={() => act("ai", () => api.post(`/api/recruitment/applications/${id}/ai-summary`, {}), "Summary ready")}>
                      {busy === "ai" && <Loader2 className="h-4 w-4 animate-spin" />}{a.ai ? "Summarise again" : "Summarise CV"}
                    </Button>
                  )}
                </div>
                {a.ai ? (
                  <div className="space-y-2 text-sm">
                    {a.ai.matchScore != null && <p><Badge className="bg-violet-600">{a.ai.matchScore}% match</Badge> <span className="text-muted-foreground">{a.ai.matchReason}</span></p>}
                    <p>{a.ai.summary}</p>
                    {a.ai.strengths.length > 0 && <div><p className="text-xs font-medium text-green-700">Strengths</p><ul className="list-disc pl-5">{a.ai.strengths.map((x) => <li key={x}>{x}</li>)}</ul></div>}
                    {a.ai.concerns.length > 0 && <div><p className="text-xs font-medium text-amber-700">To check</p><ul className="list-disc pl-5">{a.ai.concerns.map((x) => <li key={x}>{x}</li>)}</ul></div>}
                    <p className="text-xs text-muted-foreground">Made by AI from the CV ({a.ai.by}, {when(a.ai.at)}). It can be wrong: read the CV and decide yourself.</p>
                  </div>
                ) : <p className="text-xs text-muted-foreground">{a.cv ? "A short summary of the CV against this job, with strengths, things to check and a match score." : "No CV to summarise."}</p>}
              </section>
            )}

            {a.knockout?.failed && (
              <div className="flex gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div><p className="font-medium">Didn&apos;t meet a screening requirement</p><ul className="list-disc pl-4">{a.knockout.reasons.map((r) => <li key={r}>{r}</li>)}</ul></div>
              </div>
            )}

            {a.answers.length > 0 && (
              <section className="space-y-2">
                <p className="text-sm font-medium">Screening answers</p>
                <dl className="divide-y rounded-md border text-sm">
                  {a.answers.map((x) => (
                    <div key={x.id} className="grid grid-cols-5 gap-2 p-2">
                      <dt className="col-span-3 text-muted-foreground">{x.question}</dt>
                      <dd className="col-span-2 whitespace-pre-line font-medium">{x.value === "yes" ? "Yes" : x.value === "no" ? "No" : String(x.value)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {a.coverNote && (
              <section className="space-y-2">
                <p className="text-sm font-medium">Cover note</p>
                <p className="whitespace-pre-line rounded-md border p-3 text-sm">{a.coverNote}</p>
              </section>
            )}

            <section className="space-y-2">
              <p className="text-sm font-medium">Notes</p>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={2000} placeholder="Add a note for the hiring team" />
              <Button size="sm" disabled={!note.trim() || !!busy} onClick={async () => { const d = await act("note", () => api.post(`/api/recruitment/applications/${id}/notes`, { text: note }), "Note added"); if (d) setNote(""); }}>Add note</Button>
              {a.notes.map((n) => (
                <div key={n.id} className="rounded-md bg-muted/50 p-2 text-sm">
                  <p className="whitespace-pre-line">{n.text}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{n.by} · {when(n.at)}</p>
                </div>
              ))}
            </section>

            <section className="space-y-2">
              <p className="text-sm font-medium">History</p>
              <ol className="space-y-1 text-xs text-muted-foreground">
                {a.history.map((h, i) => (
                  <li key={i}>{when(h.at)} · {h.from ? `${h.from} → ${h.to}` : h.to} · {h.by}{h.note ? ` · ${h.note}` : ""}</li>
                ))}
              </ol>
              {a.consentAt && <p className="text-xs text-muted-foreground">Consent to use their data given {when(a.consentAt)}.</p>}
            </section>
          </div>
        )}
      </SheetContent>
      {scheduling && a && <ScheduleDialog applicationId={id} candidate={a.name} onClose={(ok) => { setScheduling(false); if (ok) { load(); onChanged && onChanged(); } }} />}
      {openIv && <InterviewSheet id={openIv} onClose={() => { setOpenIv(null); load(); }} onChanged={load} />}
    </Sheet>
  );
}
