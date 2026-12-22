"use client";

// BADE staff only (support accounts, isDev): career applications and referral partners
// (backend lib/referrals.js).
//   GET  /api/bade/career-applications?status=      approve / reject
//   GET  /api/bade/referral-commissions              release payouts (BADE's Paystack balance)
//   POST /api/bade/referral-commissions/release { businessIds }   /:businessId/retry

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, RefreshCw, Send, X } from "lucide-react";
import api from "@/lib/api";
import { useUser } from "@/components/UserProvider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { confirm } from "@/lib/feedback";

const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (d) => (d ? new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "");
const idem = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));

function Applications() {
  const [status, setStatus] = useState("new");
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    setRows(null);
    const r = await api.get(`/api/bade/career-applications${status ? `?status=${status}` : ""}`);
    if (r.ok) setRows(r.data?.applications || []);
    else { ErrorMessage(r.error || "Could not load the applications"); setRows([]); }
  }, [status]);
  useEffect(() => { load(); }, [load]);
  const act = async (id, what) => {
    setBusy(`${what}-${id}`);
    const r = await api.post(`/api/bade/career-applications/${id}/${what}`, {});
    setBusy("");
    if (!r.ok) return ErrorMessage(r.error || r.data?.error || "That didn't work");
    SuccessToast(what === "approve" ? `Approved: code ${r.data?.code} emailed` : "Rejected");
    load();
  };
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle className="text-base">Career applications</CardTitle>
          <CardDescription>Approving gives the applicant a referral code and emails it with their link.</CardDescription>
        </div>
        <div className="flex flex-wrap gap-1">
          {[["new", "New"], ["reviewing", "Reviewing"], ["approved", "Partners"], ["rejected", "Rejected"], ["", "All"]].map(([v, l]) => (
            <button key={l} type="button" onClick={() => setStatus(v)} className={`rounded-full px-3 py-1 text-xs ${status === v ? "bg-foreground text-background" : "bg-muted text-muted-foreground"}`}>{l}</button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="divide-y">
        {!rows && <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>}
        {rows && rows.length === 0 && <p className="py-4 text-sm text-muted-foreground">None.</p>}
        {(rows || []).map((a) => (
          <div key={a.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-0.5 text-sm">
              <p className="font-medium">{a.fullName} <span className="font-normal text-muted-foreground">· {a.location}</span></p>
              <p className="text-xs text-muted-foreground">{a.email} · {a.phone} · applied {day(a.createdAt)}</p>
              {(a.marketingType || a.experience || a.company) && <p className="text-xs text-muted-foreground">{[a.marketingType, a.experience, a.company].filter(Boolean).join(" · ")}</p>}
              {a.motivation && <p className="line-clamp-2 text-xs">{a.motivation}</p>}
              {a.referral && (
                <p className="text-xs">
                  Code <b>{a.referral.code}</b> · {a.referral.signups} signup(s), {a.referral.paid} paid · earned {naira(a.referral.earned)} ·{" "}
                  {a.referral.bank ? `${a.referral.bank.bankName} ••••${a.referral.bank.accountEnd}` : <span className="text-amber-700">no bank account yet</span>}
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Badge variant="secondary" className="capitalize">{a.status}</Badge>
              {!a.referral && a.status !== "rejected" && (
                <>
                  <Button size="sm" onClick={() => act(a.id, "approve")} disabled={Boolean(busy)}>{busy === `approve-${a.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />}Approve</Button>
                  <Button size="sm" variant="outline" onClick={() => act(a.id, "reject")} disabled={Boolean(busy)}><X className="mr-1 h-4 w-4" />Reject</Button>
                </>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function Commissions() {
  const [rows, setRows] = useState(null);
  const [chosen, setChosen] = useState({});
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await api.get("/api/bade/referral-commissions");
    if (r.ok) setRows(r.data?.commissions || []);
    else { ErrorMessage(r.error || "Could not load the commissions"); setRows([]); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const payable = (rows || []).filter((c) => c.payable);
  const ids = Object.keys(chosen).filter((k) => chosen[k]);
  const total = (rows || []).filter((c) => chosen[c.businessId]).reduce((t, c) => t + c.net, 0);
  const release = async () => {
    if (!ids.length) return;
    if (!(await confirm({ title: `Pay ${ids.length} commission(s), ${naira(total)} in all, from BADE's Paystack balance?`, confirmText: "Pay commissions" }))) return;
    setBusy(true);
    const r = await api.post("/api/bade/referral-commissions/release", { businessIds: ids }, { headers: { "Idempotency-Key": idem() } });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.error || "The payouts couldn't be released");
    const res = r.data?.results || [];
    SuccessToast(`${res.filter((x) => ["paid", "sending"].includes(x.status)).length} sent, ${res.filter((x) => x.status === "skipped" || x.status === "failed").length} not sent`);
    const problems = res.filter((x) => x.reason);
    if (problems.length) ErrorMessage(problems.map((x) => x.reason).join("; "));
    setChosen({});
    load();
  };
  const retry = async (id) => {
    const r = await api.post(`/api/bade/referral-commissions/${id}/retry`, {});
    if (!r.ok) return ErrorMessage(r.error || "That didn't work");
    SuccessToast("Ready to release again");
    load();
  };
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle className="text-base">Commissions</CardTitle>
          <CardDescription>10% of each referred business&apos;s first payment before VAT, less 5% WHT (kept to remit). Payable 14 days after the payment, once the partner has a bank account.</CardDescription>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
          <Button size="sm" onClick={release} disabled={busy || !ids.length}>{busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}Pay {ids.length ? `${ids.length} · ${naira(total)}` : "selected"}</Button>
        </div>
      </CardHeader>
      <CardContent>
        {payable.length > 0 && (
          <button type="button" className="mb-2 text-xs underline" onClick={() => setChosen(Object.fromEntries(payable.map((c) => [c.businessId, true])))}>Select all payable ({payable.length})</button>
        )}
        <div className="divide-y">
          {!rows && <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>}
          {rows && rows.length === 0 && <p className="py-4 text-sm text-muted-foreground">No commissions yet.</p>}
          {(rows || []).map((c) => (
            <div key={c.businessId} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <label className="flex min-w-0 items-start gap-2">
                <input type="checkbox" className="mt-1" disabled={!c.payable} checked={Boolean(chosen[c.businessId])} onChange={(e) => setChosen((x) => ({ ...x, [c.businessId]: e.target.checked }))} />
                <span>
                  <span className="font-medium">{c.business}</span> <span className="text-muted-foreground">· {c.referrer ? `${c.referrer.name} (${c.referrer.code})` : "unknown partner"}</span>
                  <span className="block text-xs text-muted-foreground">Earned {day(c.earnedAt)} · payable {day(c.payableAt)}{c.referrer && !c.referrer.hasBank ? " · no bank account yet" : ""}{c.voidReason ? ` · ${c.voidReason}` : ""}{c.lastError ? ` · ${c.lastError}` : ""}</span>
                </span>
              </label>
              <div className="flex items-center gap-2 text-right">
                <span><span className="font-semibold">{naira(c.net)}</span><span className="block text-xs text-muted-foreground">{naira(c.gross)} − {naira(c.wht)} WHT</span></span>
                <Badge variant={c.status === "paid" ? "default" : c.status === "failed" ? "destructive" : "secondary"} className="capitalize">{c.status}</Badge>
                {c.status === "failed" && <Button size="sm" variant="outline" onClick={() => retry(c.businessId)}>Retry</Button>}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function BadeReferralsPage() {
  const { user: session } = useUser() || {};
  if (session?.user?.isDev !== true) {
    return <p className="p-6 text-sm text-muted-foreground">This page is for BADE staff.</p>;
  }
  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Referral partners</h1>
        <p className="text-sm text-muted-foreground">Career applicants who refer businesses to BADE, and their commissions.</p>
      </div>
      <Applications />
      <Commissions />
    </div>
  );
}
