"use client";

// The talent pool (HR; backend lib/recruitment/talent.js): every candidate across jobs, searchable;
// keep good ones with tags and invite them to apply for another open job.

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import moment from "moment";
import { Loader2, Search, Star } from "lucide-react";
import api from "@/lib/api";
import { confirm, askFor } from "@/lib/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { selectCls } from "./shared";

const STAGE = { applied: "Applied", screening: "Screening", interview: "Interview", assessment: "Assessment", offer: "Offer", hired: "Hired", rejected: "Rejected", withdrawn: "Withdrawn" };

export default function TalentPool({ openJobs }) {
  const router = useRouter();
  const pathname = usePathname();
  const [f, setF] = useState({ q: "", stage: "", inPool: "", tag: "" });
  const [qLive, setQLive] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState("");

  useEffect(() => { const t = setTimeout(() => setF((p) => ({ ...p, q: qLive.trim() })), 350); return () => clearTimeout(t); }, [qLive]);
  useEffect(() => setPage(1), [f]);
  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page) });
    for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
    const r = await api.get(`/api/recruitment/pool?${p}`);
    if (r.ok) setData(r.data);
    else ErrorMessage(r.data?.error || r.error || "Couldn't load the talent pool");
  }, [f, page]);
  useEffect(() => { load(); }, [load]);

  const togglePool = async (c) => {
    let tags = c.tags;
    if (!c.inPool) {
      const answer = await askFor({ title: "Keep in the talent pool", fields: [{ name: "value", label: "Tags (comma separated, optional)", placeholder: "e.g. strong sales, reapply 2027", value: c.tags.join(", "), type: "text" }], confirmText: "Keep in pool" });
      const t = answer ? answer.value : null;
      if (t === null) return;
      tags = t.split(",").map((x) => x.trim()).filter(Boolean);
    }
    setBusy(`p${c._id}`);
    const r = await api.put(`/api/recruitment/applications/${c._id}/pool`, { inPool: !c.inPool, tags });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not saved");
    SuccessToast(c.inPool ? "Taken out of the pool" : "Kept in the talent pool");
    load();
  };
  const invite = async (c, jobId) => {
    if (!jobId) return;
    const job = openJobs.find((j) => j._id === jobId);
    if (!(await confirm({ title: `Email ${c.name} an invitation to apply for ${job?.title}?`, confirmText: "Send invitation" }))) return;
    setBusy(`i${c._id}`);
    const r = await api.post(`/api/recruitment/applications/${c._id}/invite`, { jobId });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not sent");
    SuccessToast("Invitation sent");
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={qLive} onChange={(e) => setQLive(e.target.value)} placeholder="Name, email, phone, place, job or tag" className="pl-9" />
        </div>
        <select className={selectCls} value={f.stage} onChange={(e) => setF((p) => ({ ...p, stage: e.target.value }))}>
          <option value="">Everyone</option><option value="active">In progress</option><option value="past">Rejected / withdrawn</option><option value="hired">Hired</option>
        </select>
        <select className={selectCls} value={f.inPool ? `pool:${f.tag}` : ""} onChange={(e) => { const v = e.target.value; setF((p) => ({ ...p, inPool: v ? "1" : "", tag: v.startsWith("pool:") ? v.slice(5) : "" })); }}>
          <option value="">In the pool or not</option>
          <option value="pool:">Kept in the pool</option>
          {(data?.tags || []).map((t) => <option key={t} value={`pool:${t}`}>Tag: {t}</option>)}
        </select>
      </div>
      {data && (
        <div className="space-y-2 md:hidden">
          {data.candidates.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No candidates found.</p> : data.candidates.map((c) => (
            <div key={c._id} className="space-y-2 rounded-lg border bg-background p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <button type="button" className="text-left font-medium text-blue-600" onClick={() => router.push(`${pathname}?tab=pool&application=${c._id}`)}>{c.name}</button>
                <Badge variant={c.stage === "rejected" || c.stage === "withdrawn" ? "secondary" : "outline"}>{STAGE[c.stage]}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">{c.job} · {moment(c.appliedAt).format("D MMM YYYY")}{c.location ? ` · ${c.location}` : ""}{c.matchScore != null ? ` · AI match ${c.matchScore}%` : ""}</p>
              {c.tags.length > 0 && <p className="text-xs text-muted-foreground">Tags: {c.tags.join(", ")}</p>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant={c.inPool ? "default" : "outline"} disabled={!!busy} onClick={() => togglePool(c)}><Star className="h-3.5 w-3.5" />{c.inPool ? "In pool" : "Keep"}</Button>
                <select className="h-9 min-w-0 flex-1 rounded-md border bg-background px-2 text-xs" value="" disabled={!!busy || !openJobs.length} onChange={(e) => invite(c, e.target.value)}>
                  <option value="">{openJobs.length ? "Invite to a job…" : "No open jobs"}</option>
                  {openJobs.filter((j) => j._id !== c.jobId).map((j) => <option key={j._id} value={j._id}>{j.title}</option>)}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
      {!data ? <Loader2 className="h-4 w-4 animate-spin" /> : (
        <div className="hidden overflow-x-auto rounded-md border md:block">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Candidate</TableHead><TableHead>Applied for</TableHead><TableHead>Stage</TableHead><TableHead>Pool</TableHead><TableHead className="text-right">Invite to</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {data.candidates.length === 0 ? <TableRow><TableCell colSpan={5} className="h-20 text-center text-muted-foreground">No candidates found.</TableCell></TableRow> : data.candidates.map((c) => (
                <TableRow key={c._id}>
                  <TableCell>
                    <button type="button" className="text-left font-medium text-blue-600 hover:underline" onClick={() => router.push(`${pathname}?tab=pool&application=${c._id}`)}>{c.name}</button>
                    <span className="block text-xs text-muted-foreground">{[c.location, c.email].filter(Boolean).join(" · ")}</span>
                  </TableCell>
                  <TableCell className="text-sm">{c.job}<span className="block text-xs text-muted-foreground">{moment(c.appliedAt).format("D MMM YYYY")}{c.matchScore != null ? ` · AI match ${c.matchScore}%` : ""}</span></TableCell>
                  <TableCell><Badge variant={c.stage === "rejected" || c.stage === "withdrawn" ? "secondary" : "outline"}>{STAGE[c.stage]}</Badge></TableCell>
                  <TableCell>
                    <Button size="sm" variant={c.inPool ? "default" : "outline"} disabled={!!busy} onClick={() => togglePool(c)}><Star className="h-3.5 w-3.5" />{c.inPool ? "In pool" : "Keep"}</Button>
                    {c.tags.length > 0 && <span className="mt-1 block text-xs text-muted-foreground">{c.tags.join(", ")}</span>}
                  </TableCell>
                  <TableCell className="text-right">
                    <select className="h-8 rounded-md border bg-background px-2 text-xs" value="" disabled={!!busy || !openJobs.length} onChange={(e) => invite(c, e.target.value)}>
                      <option value="">{openJobs.length ? "Choose a job…" : "No open jobs"}</option>
                      {openJobs.filter((j) => j._id !== c.jobId).map((j) => <option key={j._id} value={j._id}>{j.title}</option>)}
                    </select>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {data && (page > 1 || data.more) && (
        <div className="flex justify-center gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
          <Button size="sm" variant="outline" disabled={!data.more} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      )}
      <p className="text-xs text-muted-foreground">Rejected and withdrawn candidates are still deleted after your retention period (Careers page settings), pool or not.</p>
    </div>
  );
}
