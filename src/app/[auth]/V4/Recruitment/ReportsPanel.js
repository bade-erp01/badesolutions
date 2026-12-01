"use client";

// Recruitment report (HR; backend lib/recruitment/talent.js report): applications received in a
// period (90 days by default), optionally one job.

import { useCallback, useEffect, useState } from "react";
import moment from "moment";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorMessage } from "../../../../../Functions/Mics";
import { selectCls } from "./shared";

const STAGE = { applied: "Applied", screening: "Screening", interview: "Interview", assessment: "Assessment", offer: "Offer", hired: "Hired" };
const SOURCE = { "careers page": "Careers page", "job-board": "Job boards", "talent-pool": "Talent pool invitation" };

export default function ReportsPanel({ jobs }) {
  const [f, setF] = useState({ from: moment().subtract(90, "days").format("YYYY-MM-DD"), to: moment().format("YYYY-MM-DD"), job: "" });
  const [data, setData] = useState(null);
  const load = useCallback(async () => {
    const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
    const r = await api.get(`/api/recruitment/reports?${p}`);
    if (r.ok) setData(r.data);
    else ErrorMessage(r.data?.error || r.error || "Couldn't load the report");
  }, [f]);
  useEffect(() => { load(); }, [load]);

  const max = data ? Math.max(...data.funnel.map((x) => x.count), 1) : 1;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
        <label className="space-y-1 text-sm"><span className="block text-muted-foreground">From</span><Input type="date" value={f.from} onChange={(e) => setF((p) => ({ ...p, from: e.target.value }))} /></label>
        <label className="space-y-1 text-sm"><span className="block text-muted-foreground">To</span><Input type="date" value={f.to} onChange={(e) => setF((p) => ({ ...p, to: e.target.value }))} /></label>
        <label className="col-span-2 space-y-1 text-sm sm:col-span-1"><span className="block text-muted-foreground">Job</span>
          <select className={`${selectCls} w-full sm:w-56`} value={f.job} onChange={(e) => setF((p) => ({ ...p, job: e.target.value }))}>
            <option value="">All jobs</option>
            {jobs.map((j) => <option key={j._id} value={j._id}>{j.title}</option>)}
          </select>
        </label>
      </div>
      {!data ? <Loader2 className="h-4 w-4 animate-spin" /> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tile label="Applications" value={data.totals.applications} hint={`${data.totals.flagged} missed a screening requirement`} />
            <Tile label="Hired" value={data.totals.hired} hint={`${data.totals.rejected} rejected · ${data.totals.withdrawn} withdrew`} />
            <Tile label="Time to hire" value={data.timeToHire.medianDays != null ? `${data.timeToHire.medianDays} days` : "—"} hint={data.timeToHire.medianDays != null ? `median, applied → offer accepted (average ${data.timeToHire.averageDays})` : "no hires yet"} />
            <Tile label="Offer acceptance" value={data.offers.acceptanceRate != null ? `${data.offers.acceptanceRate}%` : "—"} hint={`${data.offers.accepted} accepted · ${data.offers.declined} declined`} />
            <Tile label="First response" value={data.timeToFirstResponse.medianDays != null ? `${data.timeToFirstResponse.medianDays} days` : "—"} hint="median, applied → first move" />
            <Tile label="Interviews" value={data.interviews.held} hint={`${data.interviews.completed} fully scored${data.interviews.averageScore != null ? ` · average ${data.interviews.averageScore}/5` : ""}`} />
            <Tile label="Open jobs" value={data.openJobs.count} hint={data.openJobs.averageDaysOpen != null ? `open ${data.openJobs.averageDaysOpen} days on average` : ""} />
          </div>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Funnel: how far candidates got</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {data.funnel.map((x) => (
                <div key={x.stage} className="grid grid-cols-[5.5rem_1fr_5rem] items-center gap-2 text-sm sm:grid-cols-[7rem_1fr_6rem] sm:gap-3">
                  <span>{STAGE[x.stage]}</span>
                  <div className="h-5 rounded bg-muted"><div className="h-5 rounded bg-blue-600" style={{ width: `${(x.count / max) * 100}%` }} /></div>
                  <span className="text-right tabular-nums">{x.count}{x.ofPrevious != null ? <span className="text-xs text-muted-foreground"> ({x.ofPrevious}%)</span> : null}</span>
                </div>
              ))}
              <p className="text-xs text-muted-foreground">Each candidate counts at the furthest stage they reached, even if they were rejected later. The % is of the stage before.</p>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Where candidates came from</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-sm">
                {data.sources.length === 0 ? <p className="text-muted-foreground">No applications.</p> : data.sources.map((s) => <p key={s.source} className="flex justify-between"><span>{SOURCE[s.source] || s.source}</span><b className="tabular-nums">{s.count}</b></p>)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Why candidates were rejected</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-sm">
                {data.rejectionReasons.length === 0 ? <p className="text-muted-foreground">None.</p> : data.rejectionReasons.map((r) => <p key={r.reason} className="flex justify-between gap-3"><span>{r.reason}</span><b className="tabular-nums">{r.count}</b></p>)}
              </CardContent>
            </Card>
          </div>

          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader><TableRow><TableHead>Job</TableHead><TableHead className="text-right">Applications</TableHead><TableHead className="text-right">Interviewed</TableHead><TableHead className="text-right">Offers</TableHead><TableHead className="text-right">Hired</TableHead><TableHead className="text-right">Rejected</TableHead><TableHead className="text-right">Withdrew</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.byJob.length === 0 ? <TableRow><TableCell colSpan={7} className="h-16 text-center text-muted-foreground">No applications in this period.</TableCell></TableRow> : data.byJob.map((j) => (
                  <TableRow key={j.jobId}><TableCell className="font-medium">{j.title}</TableCell><TableCell className="text-right">{j.applications}</TableCell><TableCell className="text-right">{j.interviewed}</TableCell><TableCell className="text-right">{j.offers}</TableCell><TableCell className="text-right">{j.hired}</TableCell><TableCell className="text-right">{j.rejected}</TableCell><TableCell className="text-right">{j.withdrawn}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, hint }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}
