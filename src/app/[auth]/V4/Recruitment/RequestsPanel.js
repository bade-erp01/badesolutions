"use client";

// Hiring requests (backend lib/recruitment/requests.js): anyone asks for a role; HR approves; a
// role that isn't in the budget is then approved by an administrator or the CFO; HR turns an
// approved request into a draft job.

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import moment from "moment";
import { Loader2, Plus } from "lucide-react";
import api from "@/lib/api";
import { confirm, askFor } from "@/lib/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { TYPE_LABEL, selectCls, newKey, naira } from "./shared";

const STATUS = {
  "pending-hr": { label: "Waiting for HR", variant: "outline" },
  "pending-finance": { label: "Waiting for finance (not in budget)", variant: "outline" },
  approved: { label: "Approved", variant: "default" },
  converting: { label: "Creating the job…", variant: "secondary" },
  converted: { label: "Job created", variant: "secondary" },
  declined: { label: "Declined", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "secondary" },
};

export default function RequestsPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const [data, setData] = useState(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const r = await api.get("/api/recruitment/requests");
    if (r.ok) setData(r.data);
    else ErrorMessage(r.data?.error || r.error || "Couldn't load the requests");
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (key, call, ok) => {
    setBusy(key);
    const r = await call();
    setBusy("");
    if (!r.ok) { ErrorMessage(r.data?.error || r.error || "Not done"); return null; }
    SuccessToast(ok);
    load();
    return r.data;
  };

  if (!data) return <Loader2 className="h-4 w-4 animate-spin" />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{data.hr || data.finance ? "Every hiring request in the business." : "The roles you've asked for."}</p>
        <Button onClick={() => setAsking(true)}><Plus className="h-4 w-4" />Ask for a role</Button>
      </div>
      {data.requests.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No hiring requests yet.</CardContent></Card>
      ) : data.requests.map((q) => (
        <Card key={q._id}>
          <CardContent className="space-y-2 p-4 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{q.headcount} × {q.title}{q.department ? ` · ${q.department}` : ""}</p>
                <p className="text-xs text-muted-foreground">
                  {TYPE_LABEL[q.type]}{q.location ? ` · ${q.location}` : ""}{q.salaryMin != null || q.salaryMax != null ? ` · ${[naira(q.salaryMin), naira(q.salaryMax)].filter(Boolean).join(" – ")}/month` : ""}
                  {q.neededBy ? ` · needed by ${moment(q.neededBy).format("D MMM YYYY")}` : ""} · {q.budgeted ? "in the budget" : "not in the budget"}
                </p>
              </div>
              <Badge variant={STATUS[q.status]?.variant}>{STATUS[q.status]?.label || q.status}</Badge>
            </div>
            <p>{q.reason === "replacement" ? `Replacing ${q.replacing}. ` : "New role. "}{q.justification}</p>
            <p className="text-xs text-muted-foreground">
              Asked by {q.requestedBy.name} on {moment(q.createdAt).format("D MMM YYYY")}
              {q.hrApproval && ` · HR: ${q.hrApproval.name}`}{q.financeApproval && ` · finance: ${q.financeApproval.name}`}
              {q.decline && ` · declined by ${q.decline.by}: ${q.decline.reason}`}
            </p>
            <div className="flex flex-wrap gap-2">
              {((q.status === "pending-hr" && data.hr) || (q.status === "pending-finance" && data.finance)) && !q.mine && (
                <>
                  <Button size="sm" disabled={!!busy} onClick={() => act(`a${q._id}`, () => api.post(`/api/recruitment/requests/${q._id}/approve`, {}), "Approved")}>Approve</Button>
                  <Button size="sm" variant="outline" disabled={!!busy} onClick={async () => { const answer = await askFor({ title: "Why is it declined?", text: "The requester sees this.", fields: [{ name: "value", label: "Reason", type: "textarea", required: true }], confirmText: "Decline", danger: true }); const reason = answer ? answer.value : null; if (reason) act(`d${q._id}`, () => api.post(`/api/recruitment/requests/${q._id}/decline`, { reason }), "Declined"); }}>Decline</Button>
                </>
              )}
              {q.mine && ["pending-hr", "pending-finance"].includes(q.status) && <Button size="sm" variant="ghost" disabled={!!busy} onClick={async () => { if (await confirm({ title: "Cancel this request?", confirmText: "Cancel request", cancelText: "Keep it", danger: true })) act(`c${q._id}`, () => api.post(`/api/recruitment/requests/${q._id}/cancel`, {}), "Cancelled"); }}>Cancel request</Button>}
              {q.status === "approved" && data.hr && (
                <Button size="sm" disabled={!!busy} onClick={async () => { const d = await act(`j${q._id}`, () => api.post(`/api/recruitment/requests/${q._id}/job`, {}), "Draft job created: add the description and open it"); if (d) router.push(`${pathname}?job=${d.jobId}`); }}>{busy === `j${q._id}` && <Loader2 className="h-4 w-4 animate-spin" />}Create the job</Button>
              )}
              {q.jobId && <Button size="sm" variant="link" className="h-auto p-0" onClick={() => router.push(`${pathname}?job=${q.jobId}`)}>Open the job →</Button>}
            </div>
          </CardContent>
        </Card>
      ))}
      {asking && <AskDialog onClose={(ok) => { setAsking(false); if (ok) load(); }} />}
    </div>
  );
}

function AskDialog({ onClose }) {
  const [f, setF] = useState({ title: "", department: "", jobTitle: "", headcount: 1, type: "full-time", location: "", salaryMin: "", salaryMax: "", reason: "new", replacing: "", justification: "", neededBy: "", budgeted: true });
  const [departments, setDepartments] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get("/api/departments").then((r) => r.ok && setDepartments(r.data?.departments || [])); }, []);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e?.target ? e.target.value : e }));
  const dept = departments.find((d) => d.name === f.department);

  const save = async () => {
    setBusy(true);
    const r = await api.post("/api/recruitment/requests", { ...f, headcount: Number(f.headcount) }, { headers: { "Idempotency-Key": newKey() } });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not sent");
    SuccessToast("Sent to HR");
    onClose(true);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose(false)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Ask for a role</DialogTitle>
          <DialogDescription>HR reviews it; roles that aren&apos;t in the budget also need an administrator or the CFO.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Role *" wide><Input value={f.title} onChange={set("title")} maxLength={120} placeholder="e.g. Van driver" /></F>
          <F label="Department">
            <select className={selectCls} value={f.department} onChange={set("department")}>
              <option value="">—</option>
              {departments.map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
            </select>
          </F>
          <F label="Job title">
            <select className={selectCls} value={f.jobTitle} onChange={set("jobTitle")}>
              <option value="">—</option>
              {(dept?.jobTitles || []).map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </F>
          <F label="How many"><Input type="number" min={1} value={f.headcount} onChange={set("headcount")} /></F>
          <F label="Type"><select className={selectCls} value={f.type} onChange={set("type")}>{Object.entries(TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></F>
          <F label="Location"><Input value={f.location} onChange={set("location")} maxLength={120} /></F>
          <F label="Needed by"><Input type="date" value={f.neededBy} onChange={set("neededBy")} /></F>
          <F label="Salary from (₦/month)"><Input type="number" min={0} value={f.salaryMin} onChange={set("salaryMin")} /></F>
          <F label="Salary to (₦/month)"><Input type="number" min={0} value={f.salaryMax} onChange={set("salaryMax")} /></F>
          <F label="Why">
            <select className={selectCls} value={f.reason} onChange={set("reason")}><option value="new">A new role</option><option value="replacement">Replacing someone</option></select>
          </F>
          {f.reason === "replacement" && <F label="Replacing *"><Input value={f.replacing} onChange={set("replacing")} maxLength={120} placeholder="Who left / is leaving" /></F>}
          <F label="Why it's needed *" wide><Textarea rows={3} value={f.justification} onChange={set("justification")} maxLength={2000} /></F>
          <label className="flex items-center gap-3 text-sm sm:col-span-2"><Switch checked={f.budgeted} onCheckedChange={(v) => setF((p) => ({ ...p, budgeted: v }))} />It&apos;s in this year&apos;s budget</label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onClose(false)} disabled={busy}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Send to HR</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function F({ label, wide, children }) {
  return <div className={`space-y-1.5 ${wide ? "sm:col-span-2" : ""}`}><Label>{label}</Label>{children}</div>;
}
