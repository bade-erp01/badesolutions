"use client";

// Make or change an offer (HR or the job's hiring manager). If it needs approval (drafted by the
// hiring manager, or a salary above the job's range) the right people are asked; otherwise it
// can be sent straight away.
//   POST  /api/recruitment/applications/:id/offers      PATCH /api/recruitment/offers/:id

import { useState } from "react";
import moment from "moment";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { TYPE_LABEL, selectCls, naira } from "./shared";

export default function OfferDialog({ applicationId, candidate, job, offer, onClose }) {
  const t = offer?.terms || {};
  const [f, setF] = useState({
    jobTitle: t.jobTitle || job?.jobTitle || job?.title || "",
    department: t.department ?? job?.department ?? "",
    salary: t.salary ?? job?.salaryMax ?? "",
    startDate: t.startDate || moment().add(14, "days").format("YYYY-MM-DD"),
    type: t.type || job?.type || "full-time",
    probationMonths: t.probationMonths ?? 3,
    location: t.location ?? job?.location ?? "",
    validUntil: t.validUntil || moment().add(7, "days").format("YYYY-MM-DD"),
    terms: t.terms || "",
  });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const above = job?.salaryMax != null && Number(f.salary) > Number(job.salaryMax);

  const save = async () => {
    setBusy(true);
    const body = { ...f, salary: Number(f.salary), probationMonths: Number(f.probationMonths) };
    const r = offer ? await api.patch(`/api/recruitment/offers/${offer._id}`, body) : await api.post(`/api/recruitment/applications/${applicationId}/offers`, body);
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "The offer couldn't be saved");
    SuccessToast(r.data.offer.status === "pending-approval" ? "Saved: sent for approval" : "Saved: ready to send");
    onClose(true);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose(false)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{offer ? "Change the offer" : "Make an offer"}</DialogTitle>
          <DialogDescription>To {candidate}. The letter is written from these details; you send it in the next step.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Job title"><Input value={f.jobTitle} onChange={set("jobTitle")} maxLength={120} /></F>
          <F label="Department"><Input value={f.department} onChange={set("department")} maxLength={120} /></F>
          <F label="Net salary (₦ per month, before pension) *">
            <Input type="number" min={0} value={f.salary} onChange={set("salary")} />
            {job && (job.salaryMin != null || job.salaryMax != null) && <span className={`text-xs ${above ? "text-amber-700" : "text-muted-foreground"}`}>Job range: {[naira(job.salaryMin), naira(job.salaryMax)].filter(Boolean).join(" – ")}{above ? " · above the range: an administrator or the CFO approves" : ""}</span>}
          </F>
          <F label="Employment">
            <select className={selectCls} value={f.type} onChange={set("type")}>{Object.entries(TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </F>
          <F label="Start date *"><Input type="date" value={f.startDate} onChange={set("startDate")} /></F>
          <F label="Probation (months)"><Input type="number" min={0} max={12} value={f.probationMonths} onChange={set("probationMonths")} /></F>
          <F label="Location"><Input value={f.location} onChange={set("location")} maxLength={200} /></F>
          <F label="Offer open until *"><Input type="date" value={f.validUntil} onChange={set("validUntil")} /></F>
          <div className="space-y-1.5 sm:col-span-2"><Label>Other terms (benefits, conditions)</Label><Textarea rows={4} value={f.terms} onChange={set("terms")} maxLength={4000} placeholder="e.g. HMO cover, 21 days' annual leave, transport allowance of ₦30,000 a month" /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onClose(false)} disabled={busy}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save offer</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function F({ label, children }) {
  return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>;
}
