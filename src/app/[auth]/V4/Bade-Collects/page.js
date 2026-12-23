"use client";

// BADE staff only (isDev): businesses BADE collects online payments for, as Paystack
// subaccounts on BADE's Paystack (backend lib/payments/badeCollect.js).
//   GET  /api/bade-collect                              every business with a subaccount
//   POST /api/bade-collect/:businessId/approve          checked (e.g. CAC): no monthly limit
//   POST /api/bade-collect/:businessId/suspend          stop it (e.g. fraud): off, approval removed, and it
//                                                      can't set itself up again
//   POST /api/bade-collect/:businessId/resume           undo a stop
//   POST /api/bade-collect/:businessId/bank-change/approve | /reject { changeId }
//                                                      a change to an account in another name, held
// Below it: a business's own Paystack account (OwnPaystack.js).
// A business whose bank account name matched its own name is on at once, up to the monthly
// limit; one that didn't match waits here ("Waiting for approval").

import { useCallback, useEffect, useMemo, useState } from "react";
import { BadgeCheck, Ban, Clock, Loader2, PowerOff, RefreshCw, RotateCcw, Search } from "lucide-react";
import api from "@/lib/api";
import { useUser } from "@/components/UserProvider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { confirm } from "@/lib/feedback";
import OwnPaystack from "./OwnPaystack";
import KycReview from "./KycReview";

const naira = (n) => `₦${Math.round(Number(n) || 0).toLocaleString("en-NG")}`;
const day = (d) => (d ? new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "");

function StatusBadge({ row }) {
  if (row.status === "pending") return <Badge className="gap-1 bg-amber-100 text-amber-900 hover:bg-amber-100"><Clock className="h-3 w-3" />Waiting for approval</Badge>;
  if (row.stopped) return <Badge variant="destructive" className="gap-1"><Ban className="h-3 w-3" />Stopped by BADE</Badge>;
  if (row.status === "off") return <Badge variant="secondary" className="gap-1"><PowerOff className="h-3 w-3" />Off</Badge>;
  if (row.approved) return <Badge className="gap-1 bg-emerald-100 text-emerald-900 hover:bg-emerald-100"><BadgeCheck className="h-3 w-3" />Approved</Badge>;
  return <Badge variant="outline">On, limited</Badge>;
}

function Collects() {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState("");
  const [q, setQ] = useState("");
  const load = useCallback(async () => {
    setRows(null);
    const r = await api.get("/api/bade-collect");
    if (r.ok) setRows(r.data?.businesses || []);
    else {
      ErrorMessage(r.data?.error || r.error || "Could not load the list");
      setRows([]);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const act = async (row, what) => {
    const sure = what === "approve"
      ? await confirm({ title: `Approve ${row.companyName}?`, text: "Its monthly limit is removed. Approve only after checking the business (CAC, owner, account).", confirmText: "Approve" })
      : what === "resume"
        ? await confirm({ title: `Allow ${row.companyName} again?`, text: row.nameMatch ? "BADE collects for it at once, up to the monthly limit." : "It then waits for your approval.", confirmText: "Allow again" })
        : await confirm({ title: `Stop ${row.companyName}?`, text: "BADE stops collecting for it at once, its approval is removed, and it can't start again until you allow it.", confirmText: "Stop", danger: true });
    if (!sure) return;
    setBusy(`${what}-${row.businessId}`);
    const r = await api.post(`/api/bade-collect/${row.businessId}/${what}`, {});
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "That didn't work");
    SuccessToast(r.data?.message || "Done");
    load();
  };

  // a bank change to an account in another name: nothing changes at Paystack until it's allowed
  const decide = async (row, what) => {
    const c = row.pendingChange;
    const sure = what === "approve"
      ? await confirm({ title: `Pay ${row.companyName}'s money into ${c.accountName} (${c.bankName} ${c.accountNumber})?`, text: "Allow it only after calling the business on a number you already have.", confirmText: "Allow the change" })
      : await confirm({ title: `Refuse the change to ${c.accountName}?`, text: "The money keeps going to the same account.", confirmText: "Refuse", danger: true });
    if (!sure) return;
    setBusy(`change-${row.businessId}`);
    const r = await api.post(`/api/bade-collect/${row.businessId}/bank-change/${what}`, { changeId: c.id });
    setBusy("");
    if (!r.ok) ErrorMessage(r.data?.error || r.error || "That didn't work");
    else SuccessToast(r.data?.message || "Done");
    load();
  };

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (rows || []).filter((r) => !s || [r.companyName, r.email, r.accountName, r.subaccountCode].some((v) => String(v || "").toLowerCase().includes(s)));
  }, [rows, q]);
  const totals = useMemo(() => {
    const list = rows || [];
    return {
      pending: list.filter((r) => r.status === "pending" || r.pendingChange).length,
      on: list.filter((r) => r.on).length,
      month: list.reduce((s, r) => s + (Number(r.collectedThisMonth) || 0), 0),
    };
  }, [rows]);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Businesses</CardTitle>
          <CardDescription>
            {rows ? `${totals.on} collecting · ${totals.pending} waiting for approval · ${naira(totals.month)} collected this month` : "Loading…"}
          </CardDescription>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Business, email, account…" className="w-56 pl-8" aria-label="Search" />
          </div>
          <Button type="button" variant="outline" size="icon" onClick={load} aria-label="Reload"><RefreshCw className="h-4 w-4" /></Button>
        </div>
      </CardHeader>
      <CardContent>
        {!rows ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</p>
        ) : !shown.length ? (
          <p className="text-sm text-muted-foreground">{rows.length ? "Nothing matches." : "No business has set up BADE collects yet."}</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Business</TableHead>
                  <TableHead>Paid into</TableHead>
                  <TableHead>Name check</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">This month</TableHead>
                  <TableHead className="text-right"> </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((r) => (
                  <TableRow key={r.businessId}>
                    <TableCell>
                      <p className="font-medium">{r.companyName}</p>
                      <p className="text-xs text-muted-foreground">{r.email} · since {day(r.createdAt)}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{r.subaccountCode}</p>
                    </TableCell>
                    <TableCell>
                      <p>{r.accountName}</p>
                      <p className="max-w-[200px] truncate text-xs text-muted-foreground" title={r.bankName}>{r.bankName}</p>
                      <p className="text-xs text-muted-foreground">{r.accountNumber}</p>
                      {r.pendingChange && (
                        <div className="mt-2 space-y-1.5 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-950">
                          <p className="font-medium">Asked to change to</p>
                          <p>{r.pendingChange.accountName}, {r.pendingChange.bankName} {r.pendingChange.accountNumber}</p>
                          <p>by {r.pendingChange.requestedBy || "a user"}, {day(r.pendingChange.requestedAt)}</p>
                          <div className="flex gap-2">
                            <Button type="button" size="sm" disabled={busy !== ""} onClick={() => decide(r, "approve")}>Allow</Button>
                            <Button type="button" size="sm" variant="outline" disabled={busy !== ""} onClick={() => decide(r, "reject")}>Refuse</Button>
                          </div>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>{r.nameMatch ? <span className="text-emerald-700">Matches</span> : <span className="text-amber-700">Doesn&apos;t match</span>}</TableCell>
                    <TableCell><StatusBadge row={r} /></TableCell>
                    <TableCell className="text-right">
                      <p>{naira(r.collectedThisMonth)}</p>
                      {r.limitMonthly != null && <p className="text-xs text-muted-foreground">of {naira(r.limitMonthly)}</p>}
                      {r.owed > 0 && <p className="text-xs font-medium text-red-700">owes {naira(r.owed)}</p>}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-col items-end gap-2">
                        {!r.approved && r.status !== "off" && (
                          <Button type="button" size="sm" onClick={() => act(r, "approve")} disabled={busy !== ""} className="gap-1">
                            {busy === `approve-${r.businessId}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <BadgeCheck className="h-4 w-4" />}Approve
                          </Button>
                        )}
                        {r.stopped && (
                          <Button type="button" size="sm" variant="outline" onClick={() => act(r, "resume")} disabled={busy !== ""} className="gap-1">
                            {busy === `resume-${r.businessId}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}Allow again
                          </Button>
                        )}
                        {!r.stopped && (
                          <Button type="button" size="sm" variant="outline" onClick={() => act(r, "suspend")} disabled={busy !== ""} className="gap-1 text-red-700">
                            {busy === `suspend-${r.businessId}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}Stop
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function BadeCollectsPage() {
  const { user: session } = useUser() || {};
  if (session?.user?.isDev !== true) {
    return <p className="p-6 text-sm text-muted-foreground">This page is for BADE staff.</p>;
  }
  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">BADE collects</h1>
        <p className="text-sm text-muted-foreground">
          Businesses BADE takes online payments for, through BADE&apos;s Paystack. Paystack pays each business directly; BADE answers for refunds and chargebacks, so approve a business only after checking it.
        </p>
      </div>
      <KycReview />
      <Collects />
      <OwnPaystack />
    </div>
  );
}
