"use client";

// One interview: when, where, the panel, and the scorecards. A panel member fills in theirs (each
// criterion 1–5, a recommendation, notes) and only then sees the others'; HR and the hiring
// manager see them all, with the averages. HR / the hiring manager can cancel it.
//   GET  /api/recruitment/interviews/:id
//   PUT  /api/recruitment/interviews/:id/scorecard
//   POST /api/recruitment/interviews/:id/cancel

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import moment from "moment";
import { Loader2, Lock, Star } from "lucide-react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";

export const IV_STATUS = {
  "awaiting-candidate": { label: "Waiting for the candidate", variant: "outline" },
  scheduled: { label: "Scheduled", variant: "default" },
  completed: { label: "Completed", variant: "secondary" },
  cancelled: { label: "Cancelled", variant: "destructive" },
};
const REC_TONE = { "strong-yes": "bg-green-600", yes: "bg-green-500", no: "bg-red-400", "strong-no": "bg-red-600" };
export const lagosWhen = (d) => (d ? `${moment(d).utcOffset(60).format("ddd D MMM YYYY, h:mm A")}` : "");

export default function InterviewSheet({ id, onClose, onChanged }) {
  const router = useRouter();
  const pathname = usePathname();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    const r = await api.get(`/api/recruitment/interviews/${id}`);
    if (!r.ok) return setError(r.data?.error || r.error || "Couldn't load this interview");
    setError("");
    setData(r.data);
    const mine = r.data.myScorecard;
    setForm({ ratings: mine ? { ...mine.ratings } : {}, recommendation: mine?.recommendation || "", notes: mine?.notes || "" });
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    setBusy("score");
    const r = await api.put(`/api/recruitment/interviews/${id}/scorecard`, form);
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not saved");
    SuccessToast(r.data.updated ? "Scorecard updated" : "Scorecard submitted");
    load();
    onChanged && onChanged();
  };
  const cancel = async () => {
    setBusy("cancel");
    const r = await api.post(`/api/recruitment/interviews/${id}/cancel`, { reason });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not cancelled");
    SuccessToast("Cancelled: the candidate and the panel have been told");
    setCancelling(false);
    load();
    onChanged && onChanged();
  };

  const iv = data?.interview;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {error ? <p className="p-4 text-sm text-destructive">{error}</p> : !iv ? <div className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div> : (
          <div className="space-y-6 pb-8">
            <SheetHeader>
              <SheetTitle className="text-xl">{iv.round}: {iv.candidate.name}</SheetTitle>
              <SheetDescription>{iv.jobTitle}</SheetDescription>
            </SheetHeader>

            <div className="space-y-1 text-sm">
              <Badge variant={IV_STATUS[iv.status]?.variant}>{IV_STATUS[iv.status]?.label || iv.status}</Badge>
              <p><b>When:</b> {iv.startAt ? `${lagosWhen(iv.startAt)} (Lagos)` : `the candidate is choosing from ${iv.slots.length} times`}</p>
              <p><b>How:</b> {iv.modeLabel}{iv.where ? ` · ${iv.where}` : ""} · {iv.durationMin} min</p>
              <p><b>Panel:</b> {iv.panel.map((p) => p.name).join(", ")}</p>
              {iv.cancel && <p className="text-red-700">Cancelled by {iv.cancel.by}{iv.cancel.reason ? `: ${iv.cancel.reason}` : ""}</p>}
              <Button variant="link" className="h-auto p-0" onClick={() => router.push(`${pathname}?application=${iv.applicationId}`)}>Open the candidate (CV, answers, notes) →</Button>
            </div>

            {/* my scorecard */}
            {data.onPanel && iv.status !== "cancelled" && (
              <section className="space-y-3 rounded-md border p-3">
                <p className="font-medium">Your scorecard</p>
                {!data.canScore ? (
                  <p className="text-sm text-muted-foreground">It opens when the interview starts.</p>
                ) : (
                  <>
                    {iv.criteria.map((c) => (
                      <div key={c} className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm">{c}</span>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button key={n} type="button" aria-label={`${c}: ${n}`} onClick={() => setForm((f) => ({ ...f, ratings: { ...f.ratings, [c]: n } }))} className="p-0.5">
                              <Star className={`h-5 w-5 ${(form.ratings[c] || 0) >= n ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} />
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-2">
                      {data.recommendations.map((r) => (
                        <Button key={r.id} type="button" size="sm" variant={form.recommendation === r.id ? "default" : "outline"} onClick={() => setForm((f) => ({ ...f, recommendation: r.id }))}>{r.label}</Button>
                      ))}
                    </div>
                    <Textarea rows={3} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} maxLength={3000} placeholder="What stood out, good and bad" />
                    <Button onClick={submit} disabled={!!busy}>{busy === "score" && <Loader2 className="h-4 w-4 animate-spin" />}{data.myScorecard ? "Update scorecard" : "Submit scorecard"}</Button>
                  </>
                )}
              </section>
            )}

            {/* everyone's */}
            <section className="space-y-3">
              <p className="font-medium">Scorecards</p>
              {data.hidden > 0 ? (
                <p className="flex items-center gap-2 rounded-md bg-muted p-3 text-sm text-muted-foreground"><Lock className="h-4 w-4" />{data.hidden} submitted. You&apos;ll see them once you submit yours, so everyone scores independently.</p>
              ) : !data.scorecards.length ? (
                <p className="text-sm text-muted-foreground">None yet.</p>
              ) : (
                <>
                  {data.summary && (
                    <div className="rounded-md border p-3 text-sm">
                      <p className="font-medium">Average {data.summary.average ?? "—"} / 5 <span className="font-normal text-muted-foreground">({data.summary.count} scorecard{data.summary.count === 1 ? "" : "s"})</span></p>
                      <div className="mt-2 grid grid-cols-2 gap-1">
                        {Object.entries(data.summary.perCriterion).map(([c, v]) => <span key={c} className="text-muted-foreground">{c}: <b className="text-foreground">{v ?? "—"}</b></span>)}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {data.recommendations.filter((r) => data.summary.recommendations[r.id]).map((r) => <Badge key={r.id} className={REC_TONE[r.id]}>{r.label}: {data.summary.recommendations[r.id]}</Badge>)}
                      </div>
                    </div>
                  )}
                  {data.scorecards.map((s) => (
                    <div key={s.interviewerId} className="space-y-1 rounded-md bg-muted/50 p-3 text-sm">
                      <div className="flex items-center justify-between"><b>{s.name}</b><Badge className={REC_TONE[s.recommendation]}>{data.recommendations.find((r) => r.id === s.recommendation)?.label}</Badge></div>
                      <p className="text-xs text-muted-foreground">{Object.entries(s.ratings).map(([c, n]) => `${c} ${n}`).join(" · ")}</p>
                      {s.notes && <p className="whitespace-pre-line">{s.notes}</p>}
                    </div>
                  ))}
                </>
              )}
            </section>

            {data.canManage && ["scheduled", "awaiting-candidate"].includes(iv.status) && (
              cancelling ? (
                <div className="space-y-2 rounded-md border p-3">
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Message to the candidate (optional)" />
                  <div className="flex gap-2">
                    <Button variant="destructive" onClick={cancel} disabled={!!busy}>{busy === "cancel" && <Loader2 className="h-4 w-4 animate-spin" />}Cancel the interview</Button>
                    <Button variant="ghost" onClick={() => setCancelling(false)}>Keep it</Button>
                  </div>
                </div>
              ) : <Button variant="outline" className="border-red-300 text-red-700 hover:bg-red-50" onClick={() => setCancelling(true)}>Cancel interview</Button>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
