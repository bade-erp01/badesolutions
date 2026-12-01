"use client";

// Create / edit a job (HR). Screening questions: yes/no, number, choice or text; a question can
// flag candidates who don't meet a requirement ("must be Yes", "at least N", "one of").
//   POST  /api/recruitment/jobs        PATCH /api/recruitment/jobs/:id

import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { TYPE_LABEL, WORKPLACE_LABEL, selectCls, newKey } from "./shared";

const Q_TYPES = [["yesno", "Yes / No"], ["number", "Number"], ["choice", "Choice"], ["text", "Text"]];
const blankQ = () => ({ key: newKey(), text: "", type: "yesno", required: true, options: ["", ""], ko: "" });

const fromJob = (job) => ({
  title: job?.title || "", department: job?.department || "", jobTitle: job?.jobTitle || "", location: job?.location || "",
  type: job?.type || "full-time", workplace: job?.workplace || "on-site", openings: job?.openings || 1,
  description: job?.description || "", requirements: job?.requirements || "",
  salaryMin: job?.salaryMin ?? "", salaryMax: job?.salaryMax ?? "", showSalary: job?.showSalary === true,
  closingDate: job?.closingDate || "", hiringManagerId: job?.hiringManager?.id || "",
  criteria: (job?.criteria && job.criteria.length ? job.criteria : DEFAULT_CRITERIA).join("\n"),
});
const DEFAULT_CRITERIA = ["Relevant skills", "Experience", "Communication", "Problem solving", "Culture fit"];
const qFromJob = (q) => ({
  key: q.id, id: q.id, text: q.text, type: q.type, required: q.required !== false, options: q.options || ["", ""],
  ko: q.knockout ? (q.knockout.equals ?? (q.knockout.min != null ? String(q.knockout.min) : (q.knockout.anyOf || []).join("|"))) : "",
});
const qToBody = (q) => {
  const out = { ...(q.id ? { id: q.id } : {}), text: q.text, type: q.type, required: q.required };
  if (q.type === "choice") out.options = q.options.map((o) => o.trim()).filter(Boolean);
  if (q.ko !== "") {
    if (q.type === "yesno") out.knockout = { equals: q.ko };
    if (q.type === "number") out.knockout = { min: Number(q.ko) };
    if (q.type === "choice") out.knockout = { anyOf: q.ko.split("|").filter(Boolean) };
  }
  return out;
};

export default function JobEditor({ job, onClose }) {
  const [f, setF] = useState(() => fromJob(job));
  const [qs, setQs] = useState(() => (job?.questions || []).map(qFromJob));
  const [people, setPeople] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/api/recruitment/people").then((r) => r.ok && setPeople(r.data.people || []));
    api.get("/api/departments").then((r) => r.ok && setDepartments(r.data?.departments || []));
  }, []);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e?.target ? e.target.value : e }));
  const setQ = (i, patch) => setQs((list) => list.map((q, n) => (n === i ? { ...q, ...patch } : q)));
  const dept = departments.find((d) => d.name === f.department);

  const save = async () => {
    if (!f.title.trim()) return ErrorMessage("Give the job a title");
    setBusy(true);
    const body = { ...f, openings: Number(f.openings) || 1, questions: qs.map(qToBody), hiringManagerId: f.hiringManagerId || null, criteria: f.criteria.split("\n").map((c) => c.trim()).filter(Boolean) };
    const r = job
      ? await api.patch(`/api/recruitment/jobs/${job._id}`, body)
      : await api.post("/api/recruitment/jobs", body, { headers: { "Idempotency-Key": newKey() } });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "The job couldn't be saved");
    SuccessToast(job ? "Job saved" : "Job created as a draft: open it when it's ready");
    onClose(r.data);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose(null)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{job ? "Edit job" : "New job"}</DialogTitle>
          <DialogDescription>{job ? "Changes show on your careers page straight away if the job is open." : "Saved as a draft. Nobody sees it until you open it."}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Job title *" className="sm:col-span-2"><Input value={f.title} onChange={set("title")} maxLength={120} placeholder="e.g. Sales Executive" /></F>
          <F label="Department">
            <select className={selectCls} value={f.department} onChange={set("department")}>
              <option value="">—</option>
              {departments.map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
              {f.department && !dept && <option value={f.department}>{f.department}</option>}
            </select>
          </F>
          <F label="Job title in your structure">
            <select className={selectCls} value={f.jobTitle} onChange={set("jobTitle")}>
              <option value="">—</option>
              {(dept?.jobTitles || []).map((t) => <option key={t} value={t}>{t}</option>)}
              {f.jobTitle && !(dept?.jobTitles || []).includes(f.jobTitle) && <option value={f.jobTitle}>{f.jobTitle}</option>}
            </select>
          </F>
          <F label="Location"><Input value={f.location} onChange={set("location")} maxLength={120} placeholder="e.g. Ikeja, Lagos" /></F>
          <F label="Openings"><Input type="number" min={1} value={f.openings} onChange={set("openings")} /></F>
          <F label="Type">
            <select className={selectCls} value={f.type} onChange={set("type")}>{Object.entries(TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </F>
          <F label="Workplace">
            <select className={selectCls} value={f.workplace} onChange={set("workplace")}>{Object.entries(WORKPLACE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </F>
          <F label="Salary from (₦ / month)"><Input type="number" min={0} value={f.salaryMin} onChange={set("salaryMin")} /></F>
          <F label="Salary to (₦ / month)"><Input type="number" min={0} value={f.salaryMax} onChange={set("salaryMax")} /></F>
          <label className="flex items-center gap-3 text-sm sm:col-span-2">
            <Switch checked={f.showSalary} onCheckedChange={(v) => setF((p) => ({ ...p, showSalary: v }))} />
            Show the salary on the careers page
          </label>
          <F label="Closing date"><Input type="date" value={f.closingDate} onChange={set("closingDate")} /></F>
          <F label="Hiring manager">
            <select className={selectCls} value={f.hiringManagerId} onChange={set("hiringManagerId")}>
              <option value="">— (HR only)</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name}{p.department ? ` · ${p.department}` : ""}</option>)}
            </select>
          </F>
          <F label="About the role *" className="sm:col-span-2"><Textarea rows={6} value={f.description} onChange={set("description")} maxLength={8000} placeholder="What the person will do, who they'll work with, what you offer" /></F>
          <F label="Requirements" className="sm:col-span-2"><Textarea rows={4} value={f.requirements} onChange={set("requirements")} maxLength={5000} placeholder="Experience, skills, qualifications" /></F>
          <F label="Interview scorecard: what interviewers rate (one per line, up to 10)" className="sm:col-span-2"><Textarea rows={4} value={f.criteria} onChange={set("criteria")} maxLength={700} /></F>
        </div>

        <div className="space-y-3 border-t pt-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Screening questions</p>
              <p className="text-xs text-muted-foreground">Asked on the application form. A requirement flags candidates who don&apos;t meet it (you still decide).</p>
            </div>
            <Button type="button" size="sm" variant="outline" disabled={qs.length >= 15} onClick={() => setQs((l) => [...l, blankQ()])}><Plus className="h-4 w-4" />Add</Button>
          </div>
          {qs.map((q, i) => (
            <div key={q.key} className="space-y-3 rounded-md border p-3">
              <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                <Input value={q.text} onChange={(e) => setQ(i, { text: e.target.value })} placeholder={`Question ${i + 1}`} maxLength={200} className="w-full sm:w-auto sm:flex-1" />
                <select className={`${selectCls} w-auto flex-1 sm:w-36 sm:flex-none`} value={q.type} onChange={(e) => setQ(i, { type: e.target.value, ko: "" })}>{Q_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                <Button type="button" size="icon" variant="ghost" onClick={() => setQs((l) => l.filter((_, n) => n !== i))} aria-label="Remove question"><Trash2 className="h-4 w-4" /></Button>
              </div>
              {q.type === "choice" && (
                <div className="space-y-2">
                  {q.options.map((o, n) => (
                    <div key={n} className="flex gap-2">
                      <Input value={o} onChange={(e) => setQ(i, { options: q.options.map((x, m) => (m === n ? e.target.value : x)) })} placeholder={`Option ${n + 1}`} maxLength={80} />
                      {q.options.length > 2 && <Button type="button" size="icon" variant="ghost" onClick={() => setQ(i, { options: q.options.filter((_, m) => m !== n) })} aria-label="Remove option"><Trash2 className="h-4 w-4" /></Button>}
                    </div>
                  ))}
                  {q.options.length < 10 && <Button type="button" size="sm" variant="ghost" onClick={() => setQ(i, { options: [...q.options, ""] })}><Plus className="h-4 w-4" />Option</Button>}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <label className="flex items-center gap-2"><Switch checked={q.required} onCheckedChange={(v) => setQ(i, { required: v })} />Required</label>
                {q.type === "yesno" && (
                  <label className="flex items-center gap-2">Requirement:
                    <select className="h-8 rounded-md border bg-background px-2" value={q.ko} onChange={(e) => setQ(i, { ko: e.target.value })}>
                      <option value="">none</option><option value="yes">must answer Yes</option><option value="no">must answer No</option>
                    </select>
                  </label>
                )}
                {q.type === "number" && (
                  <label className="flex items-center gap-2">Requirement: at least
                    <Input type="number" className="h-8 w-24" value={q.ko} onChange={(e) => setQ(i, { ko: e.target.value })} placeholder="none" />
                  </label>
                )}
                {q.type === "choice" && (
                  <span className="flex flex-wrap items-center gap-2">Acceptable:
                    {q.options.filter((o) => o.trim()).map((o) => {
                      const on = q.ko.split("|").includes(o);
                      return (
                        <Button key={o} type="button" size="sm" variant={on ? "default" : "outline"} className="h-7" onClick={() => setQ(i, { ko: (on ? q.ko.split("|").filter((x) => x && x !== o) : [...q.ko.split("|").filter(Boolean), o]).join("|") })}>{o}</Button>
                      );
                    })}
                    {!q.ko && <span className="text-xs text-muted-foreground">(any)</span>}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onClose(null)} disabled={busy}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{job ? "Save" : "Create draft"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function F({ label, className = "", children }) {
  return <div className={`space-y-1.5 ${className}`}><Label>{label}</Label>{children}</div>;
}
