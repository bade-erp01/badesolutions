"use client";

// A job's pipeline: a column per stage; drag a candidate to another stage (or use the candidate's
// panel). Moves send the stage the card was in, so two people moving the same candidate can't
// overwrite each other (the second is told to refresh).
//   GET  /api/recruitment/jobs/:id/board
//   POST /api/recruitment/jobs/:id/status { status }
//   POST /api/recruitment/applications/:id/move { from, to }

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, FileText, Loader2, MessageSquare, Pencil } from "lucide-react";
import api from "@/lib/api";
import { confirm } from "@/lib/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import CandidateSheet from "./CandidateSheet";
import JobEditor from "./JobEditor";
import { JOB_STATUS, STAGE_TONE, TYPE_LABEL, WORKPLACE_LABEL, fmtDate, naira } from "./shared";

export default function Board({ jobId, onBack }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const openApp = search.get("application");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [editing, setEditing] = useState(false);
  const [q, setQ] = useState("");
  const [showClosed, setShowClosed] = useState(false);
  const [dragId, setDragId] = useState(null);
  const [phoneStage, setPhoneStage] = useState(null);

  const load = useCallback(async () => {
    const r = await api.get(`/api/recruitment/jobs/${jobId}/board`);
    if (!r.ok) return setError(r.data?.error || r.error || "Couldn't load this job");
    setError("");
    setData(r.data);
  }, [jobId]);
  useEffect(() => { load(); }, [load]);

  const open = (id) => router.push(`${pathname}?job=${jobId}&application=${id}`, { scroll: false });
  const closeSheet = () => { router.push(`${pathname}?job=${jobId}`, { scroll: false }); load(); };

  const move = async (app, to) => {
    if (!app || app.stage === to) return;
    if (to === "rejected" || to === "withdrawn") return open(app._id); // rejecting asks about the email
    setData((d) => ({ ...d, applications: d.applications.map((a) => (a._id === app._id ? { ...a, stage: to } : a)) }));
    const r = await api.post(`/api/recruitment/applications/${app._id}/move`, { from: app.stage, to });
    if (!r.ok) ErrorMessage(r.data?.error || r.error || "Not moved");
    load();
  };

  const setStatus = async (status) => {
    const msg = status === "open"
      ? { title: "Open this job?", text: "It appears on your careers page straight away.", confirmText: "Open job" }
      : status === "closed"
        ? { title: "Close this job?", text: "It leaves your careers page and no more applications come in.", confirmText: "Close job" }
        : { title: "Move this job back to draft?", text: "It leaves your careers page.", confirmText: "Move to draft" };
    if (!(await confirm(msg))) return;
    setBusy("status");
    const r = await api.post(`/api/recruitment/jobs/${jobId}/status`, { status });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not changed");
    SuccessToast(status === "open" ? "The job is open" : status === "closed" ? "The job is closed" : "Back to draft");
    load();
  };

  if (error) return <div className="space-y-3"><Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4" />Jobs</Button><p className="text-sm text-destructive">{error}</p></div>;
  if (!data) return <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>;

  const { job, hr } = data;
  const needle = q.trim().toLowerCase();
  const apps = data.applications.filter((a) => !needle || `${a.name} ${a.email} ${a.phone} ${a.location || ""}`.toLowerCase().includes(needle));
  const stages = data.stages.filter((s) => showClosed || !["rejected", "withdrawn"].includes(s.id));
  const closedCount = data.applications.filter((a) => ["rejected", "withdrawn"].includes(a.stage)).length;

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4" />Jobs</Button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>
            <Badge variant={JOB_STATUS[job.status]?.variant}>{JOB_STATUS[job.status]?.label}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {[job.department, job.location, TYPE_LABEL[job.type], WORKPLACE_LABEL[job.workplace]].filter(Boolean).join(" · ")}
            {(job.salaryMin != null || job.salaryMax != null) && ` · ${[naira(job.salaryMin), naira(job.salaryMax)].filter(Boolean).join(" – ")}${job.showSalary ? "" : " (hidden)"}`}
            {job.closingDate && ` · closes ${fmtDate(job.closingDate)}`}
            {job.hiringManager && ` · hiring manager ${job.hiringManager.name}`}
          </p>
        </div>
        {hr && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" />Edit</Button>
            {job.status !== "open" && <Button size="sm" onClick={() => setStatus("open")} disabled={!!busy}>Open job</Button>}
            {job.status === "open" && <Button size="sm" variant="outline" onClick={() => setStatus("closed")} disabled={!!busy}>Close job</Button>}
            {job.status === "open" && <Button size="sm" variant="ghost" onClick={() => setStatus("draft")} disabled={!!busy}>Back to draft</Button>}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search candidates" className="h-9 w-full sm:max-w-xs" />
        <Button size="sm" variant={showClosed ? "default" : "outline"} onClick={() => setShowClosed((v) => !v)}>
          {showClosed ? "Hide" : "Show"} rejected & withdrawn ({closedCount})
        </Button>
      </div>

      {/* phone: stage pills, then that stage's candidates; move them from the candidate's panel */}
      <div className="space-y-3 md:hidden">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {stages.map((s) => {
            const n = apps.filter((a) => a.stage === s.id).length;
            const current = (phoneStage || stages.find((x) => apps.some((a) => a.stage === x.id))?.id || stages[0]?.id) === s.id;
            return (
              <Button key={s.id} size="sm" variant={current ? "default" : "outline"} className="shrink-0" onClick={() => setPhoneStage(s.id)}>
                {s.label} <span className="ml-1 opacity-70">{n}</span>
              </Button>
            );
          })}
        </div>
        {(() => {
          const sid = phoneStage || stages.find((x) => apps.some((a) => a.stage === x.id))?.id || stages[0]?.id;
          const list = apps.filter((a) => a.stage === sid);
          if (!list.length) return <p className="py-8 text-center text-sm text-muted-foreground">No candidates here.</p>;
          return list.map((a) => (
            <button key={a._id} type="button" onClick={() => open(a._id)} className="w-full rounded-lg border bg-background p-3 text-left text-sm shadow-sm active:bg-muted/50">
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium">{a.name}</span>
                {a.flagged && <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-label="Didn't meet a screening requirement" />}
              </div>
              <span className="block truncate text-xs text-muted-foreground">{a.location || a.email}</span>
              <span className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                <span>{fmtDate(a.appliedAt)}</span>
                {a.hasCv && <FileText className="h-3.5 w-3.5" aria-label="CV" />}
                {a.notes > 0 && <span className="inline-flex items-center gap-0.5"><MessageSquare className="h-3.5 w-3.5" />{a.notes}</span>}
              </span>
            </button>
          ));
        })()}
        <p className="text-xs text-muted-foreground">Tap a candidate to move them to another stage.</p>
      </div>

      {/* tablet and laptop: the board; drag a card to another column */}
      <div className="hidden gap-3 overflow-x-auto pb-4 md:flex">
        {stages.map((s) => {
          const list = apps.filter((a) => a.stage === s.id);
          return (
            <div
              key={s.id}
              className={`flex w-64 shrink-0 flex-col rounded-lg border border-t-4 bg-muted/30 xl:w-72 ${STAGE_TONE[s.id] || ""}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); const app = data.applications.find((a) => a._id === dragId); setDragId(null); move(app, s.id); }}
            >
              <div className="flex items-center justify-between px-3 py-2">
                <p className="text-sm font-semibold">{s.label}</p>
                <Badge variant="secondary">{list.length}</Badge>
              </div>
              <div className="flex min-h-24 flex-col gap-2 px-2 pb-2">
                {list.map((a) => (
                  <button
                    type="button"
                    key={a._id}
                    draggable
                    onDragStart={() => setDragId(a._id)}
                    onClick={() => open(a._id)}
                    className="rounded-md border bg-background p-3 text-left text-sm shadow-sm transition hover:border-primary"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium">{a.name}</span>
                      {a.flagged && <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-label="Didn't meet a screening requirement" />}
                    </div>
                    <span className="block truncate text-xs text-muted-foreground">{a.location || a.email}</span>
                    <span className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{fmtDate(a.appliedAt)}</span>
                      {a.hasCv && <FileText className="h-3.5 w-3.5" aria-label="CV" />}
                      {a.notes > 0 && <span className="inline-flex items-center gap-0.5"><MessageSquare className="h-3.5 w-3.5" />{a.notes}</span>}
                    </span>
                  </button>
                ))}
                {list.length === 0 && <p className="px-1 py-4 text-center text-xs text-muted-foreground">Drop candidates here</p>}
              </div>
            </div>
          );
        })}
      </div>

      {openApp && <CandidateSheet id={openApp} onClose={closeSheet} onChanged={load} />}
      {editing && <JobEditor job={job} onClose={(saved) => { setEditing(false); if (saved) load(); }} />}
    </div>
  );
}
