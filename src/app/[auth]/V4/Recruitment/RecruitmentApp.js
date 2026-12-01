"use client";

// Recruitment: the jobs (with candidate counts), a job's pipeline (?job=<id>) and, for HR, the
// careers page settings.
//   GET /api/recruitment/jobs   { hr, jobs }
//   GET /api/recruitment/settings

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Briefcase, ExternalLink, Loader2, Plus } from "lucide-react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import JobEditor from "./JobEditor";
import Board from "./Board";
import CareersSettings from "./CareersSettings";
import CandidateSheet from "./CandidateSheet";
import RequestsPanel from "./RequestsPanel";
import TalentPool from "./TalentPool";
import ReportsPanel from "./ReportsPanel";
import InterviewSheet, { IV_STATUS, lagosWhen } from "./InterviewSheet";
import { JOB_STATUS, TYPE_LABEL, fmtDate } from "./shared";

export default function RecruitmentApp() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const jobId = search.get("job");
  const appId = search.get("application");
  const ivId = search.get("interview");
  const tab = search.get("tab");
  const [interviews, setInterviews] = useState(null);
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null); // null | "new" | job
  const [filter, setFilter] = useState("active");

  const load = useCallback(async () => {
    const [j, s, iv] = await Promise.all([api.get("/api/recruitment/jobs"), api.get("/api/recruitment/settings"), api.get("/api/recruitment/interviews/mine")]);
    if (!j.ok) return setError(j.error || "Couldn't load the jobs");
    setError("");
    setData(j.data);
    if (s.ok) setSettings(s.data);
    if (iv.ok) setInterviews(iv.data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const openJob = (id) => router.push(`${pathname}?job=${id}`, { scroll: false });
  const back = () => { router.push(pathname, { scroll: false }); load(); };
  const closeOverlay = () => { router.push(`${pathname}${tab ? `?tab=${tab}` : ""}`, { scroll: false }); load(); };

  if (error) return <div className="p-6 text-sm text-destructive">{error}</div>;
  if (!data) return <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>;

  if (jobId) return <div className="p-4 md:p-6"><Board jobId={jobId} onBack={back} /></div>;
  const todo = interviews ? interviews.toScore.length : 0;

  const jobs = data.jobs.filter((j) => (filter === "active" ? j.status !== "closed" : filter === "all" ? true : j.status === filter));
  const pageOn = settings && settings.enabled && settings.url;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Recruitment</h1>
          <p className="text-sm text-muted-foreground">Post jobs, receive applications on your careers page and move candidates through hiring.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {pageOn && <Button variant="outline" asChild><a href={settings.url} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Careers page</a></Button>}
          {data.hr && <Button onClick={() => setEditing("new")}><Plus className="h-4 w-4" />New job</Button>}
        </div>
      </div>

      {data.hr && settings && !pageOn && (
        <Card className="border-amber-300 bg-amber-50/60">
          <CardContent className="p-4 text-sm">Your careers page is off: open jobs won&apos;t be seen until you switch it on under <b>Careers page</b> below.</CardContent>
        </Card>
      )}

      <Tabs defaultValue={["interviews", "requests", "pool", "reports", "settings"].includes(tab) ? tab : !data.hr && !data.jobs.length ? "interviews" : "jobs"}>
        {/* six tabs don't fit a phone: they scroll sideways */}
        <div className="-mx-4 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        <TabsList className="w-max">
          <TabsTrigger value="jobs">Jobs</TabsTrigger>
          <TabsTrigger value="interviews">My interviews{todo ? <Badge className="ml-2 h-5 px-1.5">{todo}</Badge> : null}</TabsTrigger>
          <TabsTrigger value="requests">Hiring requests</TabsTrigger>
          {data.hr && <TabsTrigger value="pool">Talent pool</TabsTrigger>}
          {data.hr && <TabsTrigger value="reports">Reports</TabsTrigger>}
          {data.hr && <TabsTrigger value="settings">Careers page</TabsTrigger>}
        </TabsList>
        </div>

        <TabsContent value="requests"><RequestsPanel /></TabsContent>
        {data.hr && <TabsContent value="pool"><TalentPool openJobs={data.jobs.filter((j) => j.status === "open")} /></TabsContent>}
        {data.hr && <TabsContent value="reports"><ReportsPanel jobs={data.jobs} /></TabsContent>}

        <TabsContent value="interviews" className="space-y-4">
          {!interviews ? <Loader2 className="h-4 w-4 animate-spin" /> : (
            <>
              <IvList title="Scorecards to fill in" empty="Nothing to score." rows={interviews.toScore} onOpen={(id) => router.push(`${pathname}?tab=interviews&interview=${id}`, { scroll: false })} />
              <IvList title="Upcoming" empty="No interviews coming up." rows={interviews.upcoming} onOpen={(id) => router.push(`${pathname}?tab=interviews&interview=${id}`, { scroll: false })} />
              <IvList title="Scored" empty="None yet." rows={interviews.done} onOpen={(id) => router.push(`${pathname}?tab=interviews&interview=${id}`, { scroll: false })} />
            </>
          )}
        </TabsContent>

        <TabsContent value="jobs" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[["active", "Open & drafts"], ["open", "Open"], ["draft", "Drafts"], ["closed", "Closed"], ["all", "All"]].map(([k, l]) => (
              <Button key={k} size="sm" variant={filter === k ? "default" : "outline"} onClick={() => setFilter(k)}>{l}</Button>
            ))}
          </div>
          {jobs.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
                <Briefcase className="h-10 w-10 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">{data.hr ? "No jobs here yet. Create one to start hiring." : "No jobs where you are the hiring manager."}</p>
                {data.hr && <Button onClick={() => setEditing("new")}><Plus className="h-4 w-4" />New job</Button>}
              </CardContent>
            </Card>
          ) : (
            <>
            {/* phone: one card per job */}
            <div className="space-y-2 md:hidden">
              {jobs.map((j) => (
                <button key={j._id} type="button" onClick={() => openJob(j._id)} className="w-full rounded-lg border bg-background p-3 text-left shadow-sm active:bg-muted/50">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium">{j.title}</span>
                    <Badge variant={JOB_STATUS[j.status]?.variant}>{JOB_STATUS[j.status]?.label || j.status}</Badge>
                  </div>
                  <span className="block text-xs text-muted-foreground">{[j.department, j.location, TYPE_LABEL[j.type]].filter(Boolean).join(" · ")}</span>
                  <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    <span><b>{j.counts?.total || 0}</b> candidates</span>
                    <span><b>{j.counts?.active || 0}</b> in progress</span>
                    {j.counts?.applied > 0 && <span className="text-sky-700">{j.counts.applied} new{j.counts.flagged ? ` · ${j.counts.flagged} flagged` : ""}</span>}
                    {j.closingDate && <span className="text-muted-foreground">closes {fmtDate(j.closingDate)}</span>}
                  </span>
                </button>
              ))}
            </div>
            <div className="hidden overflow-x-auto rounded-md border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Job</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Candidates</TableHead>
                    <TableHead className="text-right">In progress</TableHead>
                    <TableHead className="hidden text-right md:table-cell">Hired</TableHead>
                    <TableHead className="hidden md:table-cell">Hiring manager</TableHead>
                    <TableHead className="hidden md:table-cell">Closes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jobs.map((j) => (
                    <TableRow key={j._id} className="cursor-pointer" onClick={() => openJob(j._id)}>
                      <TableCell>
                        <span className="font-medium">{j.title}</span>
                        <span className="block text-xs text-muted-foreground">{[j.department, j.location, TYPE_LABEL[j.type]].filter(Boolean).join(" · ")}</span>
                      </TableCell>
                      <TableCell><Badge variant={JOB_STATUS[j.status]?.variant}>{JOB_STATUS[j.status]?.label || j.status}</Badge></TableCell>
                      <TableCell className="text-right tabular-nums">
                        {j.counts?.total || 0}
                        {j.counts?.applied > 0 && <span className="block text-xs text-sky-700">{j.counts.applied} new{j.counts.flagged ? ` · ${j.counts.flagged} flagged` : ""}</span>}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{j.counts?.active || 0}</TableCell>
                      <TableCell className="hidden text-right tabular-nums md:table-cell">{j.counts?.hired || 0}{j.openings > 1 ? ` / ${j.openings}` : ""}</TableCell>
                      <TableCell className="hidden md:table-cell">{j.hiringManager?.name || "—"}</TableCell>
                      <TableCell className="hidden md:table-cell">{j.closingDate ? fmtDate(j.closingDate) : "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            </>
          )}
        </TabsContent>

        {data.hr && (
          <TabsContent value="settings">
            <Card>
              <CardHeader>
                <CardTitle>Careers page</CardTitle>
                <CardDescription>Your public page where candidates see your open jobs and apply.</CardDescription>
              </CardHeader>
              <CardContent>
                {settings ? <CareersSettings settings={settings} onSaved={setSettings} /> : <Loader2 className="h-4 w-4 animate-spin" />}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {ivId && <InterviewSheet id={ivId} onClose={closeOverlay} onChanged={load} />}
      {appId && !ivId && <CandidateSheet id={appId} onClose={closeOverlay} onChanged={load} />}
      {editing && <JobEditor job={editing === "new" ? null : editing} onClose={(saved) => { setEditing(null); if (saved) { if (editing === "new" && saved._id) openJob(saved._id); else load(); } }} />}
    </div>
  );
}

function IvList({ title, rows, empty, onOpen }) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base">{title}</CardTitle></CardHeader>
      <CardContent>
        {!rows.length ? <p className="text-sm text-muted-foreground">{empty}</p> : (
          <div className="divide-y rounded-md border">
            {rows.map((r) => (
              <button key={r._id} type="button" onClick={() => onOpen(r._id)} className="flex w-full items-center justify-between gap-3 p-3 text-left text-sm hover:bg-muted/50">
                <span>
                  <b>{r.candidate.name}</b> · {r.round}
                  <span className="block text-xs text-muted-foreground">{r.jobTitle} · {r.modeLabel} · {r.startAt ? `${lagosWhen(r.startAt)} (Lagos)` : "time not chosen yet"}</span>
                </span>
                <Badge variant={IV_STATUS[r.status]?.variant}>{IV_STATUS[r.status]?.label}</Badge>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
