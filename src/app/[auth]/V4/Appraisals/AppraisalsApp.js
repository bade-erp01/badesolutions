"use client";

// Appraisals: my appraisals, the ones I review, HR's sign-off queue, and (HR) the cycles.
//   GET /api/appraisals/me   { hr, mine, toReview, hrQueue }
// An appraisal opens in ReviewSheet (also from ?review=<id>, the link in notifications).

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Briefcase, ClipboardCheck, Loader2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ReviewSheet from "./ReviewSheet";
import CycleManager from "./CycleManager";
import LeavePanel from "./LeavePanel";
import { STAGE, score, fmtWhen } from "./shared";

function ReviewTable({ rows, onOpen, show = "employee", empty }) {
  if (!rows.length) return <p className="py-8 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Cycle</TableHead>
            {show !== "mine" && <TableHead>Employee</TableHead>}
            {show !== "review" && <TableHead>Reviewer</TableHead>}
            <TableHead>Step</TableHead>
            <TableHead className="text-right">Score</TableHead>
            <TableHead className="hidden md:table-cell">Updated</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r._id} className="cursor-pointer" onClick={() => onOpen(r._id)}>
              <TableCell className="font-medium">{r.cycleName}</TableCell>
              {show !== "mine" && <TableCell>{r.employee?.name}<span className="block text-xs text-muted-foreground">{r.employee?.department}</span></TableCell>}
              {show !== "review" && <TableCell>{r.reviewer?.name}</TableCell>}
              <TableCell><Badge variant={STAGE[r.stage]?.variant || "outline"}>{STAGE[r.stage]?.label || r.stage}</Badge></TableCell>
              <TableCell className="text-right tabular-nums">
                {r.finalScore != null ? <>{score(r.finalScore)}<span className="block text-xs text-muted-foreground">{r.rating}</span></> : r.managerScore != null ? score(r.managerScore) : r.selfScore != null ? <span className="text-muted-foreground">{score(r.selfScore)} (self)</span> : "—"}
              </TableCell>
              <TableCell className="hidden text-xs text-muted-foreground md:table-cell">{fmtWhen(r.updatedAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default function AppraisalsApp() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const openId = search.get("review");
  const tabParam = search.get("tab");

  const load = useCallback(async () => {
    const r = await api.get("/api/appraisals/me");
    if (!r.ok) return setError(r.error || "Couldn't load your appraisals");
    setError("");
    setData(r.data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const open = (id) => router.push(`${pathname}?review=${id}`, { scroll: false });
  const close = () => {
    router.push(pathname, { scroll: false });
    load();
  };

  if (error) return <div className="p-6 text-sm text-destructive">{error}</div>;
  if (!data) return <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>;

  const waitingOnMe = [
    ...data.mine.filter((r) => r.stage === "self" || r.stage === "acknowledge"),
    ...data.toReview.filter((r) => r.stage === "manager"),
    ...data.hrQueue,
  ].length;

  return (
    <div className="space-y-4 p-1">
      <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-2 text-lg font-bold"><ClipboardCheck className="h-5 w-5" />Human Resources</h1>
        <p className="text-sm text-muted-foreground">
          {waitingOnMe ? `${waitingOnMe} appraisal${waitingOnMe === 1 ? "" : "s"} waiting on you.` : "Nothing waiting on you."} Each appraisal goes: your self-review → your manager&apos;s review → HR sign-off → you acknowledge it.
        </p>
      </div>
      {/* Recruitment is part of the Human Resources app (/V4/Recruitment) */}
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><Link href={pathname.replace(/\/Appraisals.*$/, "/Recruitment")}><Briefcase className="h-4 w-4" />Recruitment</Link></Button>
        {/* Payroll is part of the Human Resources app too (/V4/Payroll), for HR managers and admins */}
        {data.hr && <Button asChild variant="outline"><Link href={pathname.replace(/\/Appraisals.*$/, "/Payroll")}><Wallet className="h-4 w-4" />Payroll</Link></Button>}
      </div>
      </div>

      <Tabs defaultValue={tabParam === "leave" ? "leave" : tabParam === "cycles" && data.hr ? "cycles" : data.hrQueue.length ? "hr" : data.toReview.some((r) => r.stage === "manager") ? "review" : "mine"}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="mine">My appraisals ({data.mine.length})</TabsTrigger>
          <TabsTrigger value="leave">Leave</TabsTrigger>
          {data.toReview.length > 0 && <TabsTrigger value="review">To review ({data.toReview.filter((r) => r.stage === "manager").length})</TabsTrigger>}
          {data.hr && <TabsTrigger value="hr">HR sign-off ({data.hrQueue.length})</TabsTrigger>}
          {data.hr && <TabsTrigger value="cycles">Cycles</TabsTrigger>}
        </TabsList>

        <TabsContent value="mine">
          <Card>
            <CardHeader><CardTitle className="text-base">My appraisals</CardTitle><CardDescription>Your own appraisals. Your manager&apos;s scores show once HR has signed it off.</CardDescription></CardHeader>
            <CardContent><ReviewTable rows={data.mine} onOpen={open} show="mine" empty="You have no appraisals yet." /></CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="leave">
          <LeavePanel />
        </TabsContent>
        <TabsContent value="review">
          <Card>
            <CardHeader><CardTitle className="text-base">Appraisals I review</CardTitle><CardDescription>Staff you review. You can open one once they have submitted their self-review.</CardDescription></CardHeader>
            <CardContent><ReviewTable rows={data.toReview} onOpen={open} show="review" empty="Nobody to review." /></CardContent>
          </Card>
        </TabsContent>
        {data.hr && (
          <TabsContent value="hr">
            <Card>
              <CardHeader><CardTitle className="text-base">Waiting for HR sign-off</CardTitle><CardDescription>Reviewed by their manager; sign off or send back.</CardDescription></CardHeader>
              <CardContent><ReviewTable rows={data.hrQueue} onOpen={open} empty="Nothing to sign off." /></CardContent>
            </Card>
          </TabsContent>
        )}
        {data.hr && (
          <TabsContent value="cycles">
            <CycleManager onOpenReview={open} />
          </TabsContent>
        )}
      </Tabs>

      {openId && <ReviewSheet id={openId} onClose={close} />}
    </div>
  );
}
