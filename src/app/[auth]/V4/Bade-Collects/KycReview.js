"use client";

// BADE staff: KYC before a business collects through BADE's Paystack (backend lib/payments/kyc.js).
//   GET  /api/bade-collect/kyc[?all=1]          the queue (oldest first)
//   GET  /api/bade-collect/:businessId/kyc      everything, with 10-minute links to the documents
//   POST /api/bade-collect/:businessId/kyc      { action: approve | reject | more, reason }

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, ExternalLink, Loader2, MessageSquareWarning, RefreshCw, ShieldX } from "lucide-react";
import api from "@/lib/api";
import { askFor, confirm, toastError, toastSuccess } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { safeUrl } from "@/lib/security/safeUrl";

const when = (d) => (d ? new Date(d).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }) : "—");
const STATUS = { submitted: "Waiting", checking: "Checking", more: "Asked for more", approved: "Approved", rejected: "Refused", none: "Not sent" };

export default function KycReview() {
  const [rows, setRows] = useState(null);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(null); // businessId
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const r = await api.get(`/api/bade-collect/kyc${all ? "?all=1" : ""}`);
    if (!r.ok) return toastError(r.data?.error || "Couldn't load the KYC queue.");
    return setRows(r.data?.businesses || []);
  }, [all]);
  useEffect(() => { load(); }, [load]);

  const openOne = async (id) => {
    setOpen(id);
    setDetail(null);
    const r = await api.get(`/api/bade-collect/${encodeURIComponent(id)}/kyc`);
    if (!r.ok) { setOpen(null); return toastError(r.data?.error || "Couldn't open it."); }
    return setDetail(r.data);
  };

  const decide = async (action) => {
    let reason = "";
    if (action === "approve") {
      const ok = await confirm({ title: `Approve ${detail.request === "basic" ? "Basic" : "full"} KYC?`, text: detail.request === "basic" ? "They can collect up to ₦300,000 a month until full KYC." : "They can collect with no monthly limit.", confirmText: "Approve" });
      if (!ok) return;
    } else {
      const res = await askFor({
        title: action === "reject" ? "Refuse KYC" : "Ask for more",
        text: "The business sees this message.",
        fields: [{ name: "reason", label: action === "reject" ? "Why it's refused" : "What's needed", type: "textarea", required: true }],
        confirmText: action === "reject" ? "Refuse" : "Send",
        danger: action === "reject",
      });
      if (!res) return;
      reason = String(res.reason || "").trim();
    }
    setBusy(action);
    const r = await api.post(`/api/bade-collect/${encodeURIComponent(open)}/kyc`, { action, reason });
    setBusy("");
    if (!r.ok) return toastError(r.data?.error || "Couldn't save it.");
    toastSuccess(r.data?.message || "Saved");
    await openOne(open);
    return load();
  };

  const waiting = detail && ["submitted", "checking", "more"].includes(detail.status);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>KYC</CardTitle>
          <CardDescription>Businesses must be verified before BADE collects for them. Oldest first.</CardDescription>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setAll((x) => !x)}>{all ? "Waiting only" : "Show all"}</Button>
          <Button size="sm" variant="outline" onClick={load} className="gap-1"><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
        </div>
      </CardHeader>
      <CardContent>
        {!rows ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
        ) : rows.length === 0 ? (
          <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{all ? "No business has sent KYC yet." : "Nothing waiting."}</p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Business</th>
                  <th className="px-3 py-2 text-left">Asked for</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  <th className="px-3 py-2 text-left">Sent</th>
                  <th className="px-3 py-2 text-right">Documents</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="cursor-pointer border-t hover:bg-muted/40" onClick={() => openOne(r.id)}>
                    <td className="px-3 py-2 font-medium">{r.name}{r.existing ? <span className="ml-2 text-xs text-muted-foreground">(already collecting)</span> : null}</td>
                    <td className="px-3 py-2">{r.request === "basic" ? "Basic" : "Full"}</td>
                    <td className="px-3 py-2"><Badge variant={r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"}>{STATUS[r.status] || r.status}</Badge></td>
                    <td className="px-3 py-2 text-muted-foreground">{when(r.submittedAt)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.documents}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>

      <Dialog open={Boolean(open)} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detail?.business?.name || "KYC"}</DialogTitle>
            <DialogDescription>{detail ? `${detail.request === "basic" ? "Basic" : "Full"} KYC · ${STATUS[detail.status] || detail.status}${detail.level ? ` · approved level: ${detail.level}` : ""}` : "Loading…"}</DialogDescription>
          </DialogHeader>
          {!detail ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">Identity</p>
                  <p>NIN: <span className="font-mono">{detail.identityFull?.nin || "—"}</span></p>
                  <p>BVN: <span className="font-mono">{detail.identityFull?.bvn || "—"}</span></p>
                  <p className="mt-1 text-xs text-muted-foreground">Check the name and date of birth match the owner or a director.</p>
                </div>
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">Company</p>
                  <p>CAC: <span className="font-mono">{detail.company?.rc || "—"}</span></p>
                  <p>TIN: <span className="font-mono">{detail.company?.tin || "—"}</span></p>
                  <p className="mt-1">Bank name: {detail.bank ? `${detail.bank.accountName} ${detail.bank.nameMatch ? "(matches)" : "(doesn't match)"}` : "—"}</p>
                </div>
              </div>

              {detail.checks && (
                <div className="rounded-md border p-3">
                  <p className="mb-1 text-xs text-muted-foreground">Automatic checks ({detail.checks.by}, {when(detail.checks.at)})</p>
                  {detail.checks.error && <p className="text-xs text-destructive">The provider didn&apos;t answer: {detail.checks.error}. Check by hand.</p>}
                  {detail.checks.id && <p>{detail.checks.id.kind.toUpperCase()}: {detail.checks.id.found ? `${detail.checks.id.name}${detail.checks.id.dob ? `, born ${detail.checks.id.dob}` : ""}` : "not found"}</p>}
                  {detail.checks.cac && <p>CAC: {detail.checks.cac.found ? `${detail.checks.cac.name} (${detail.checks.cac.status || "status unknown"}) — ${detail.checks.cac.matchesBusiness ? "matches the business name" : "doesn't match the business name"}` : "not found"}</p>}
                </div>
              )}

              <div className="rounded-md border p-3">
                <p className="mb-2 text-xs text-muted-foreground">Documents (links work for 10 minutes)</p>
                {detail.documents?.length ? (
                  <ul className="space-y-1">
                    {detail.documents.map((d) => (
                      <li key={d.id} className="flex items-center justify-between gap-2">
                        <span className="truncate">{d.label}: {d.name}</span>
                        {d.link && safeUrl(d.link) ? (
                          <a href={safeUrl(d.link)} target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-1 text-primary underline">Open <ExternalLink className="h-3 w-3" /></a>
                        ) : <span className="text-xs text-muted-foreground">no link</span>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-muted-foreground">None uploaded.</p>}
              </div>

              {detail.reason && <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">Last message to the business: {detail.reason}</p>}

              {waiting && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => decide("approve")} disabled={Boolean(busy)} className="gap-1"><BadgeCheck className="h-4 w-4" /> Approve</Button>
                  <Button size="sm" variant="outline" onClick={() => decide("more")} disabled={Boolean(busy)} className="gap-1"><MessageSquareWarning className="h-4 w-4" /> Ask for more</Button>
                  <Button size="sm" variant="destructive" onClick={() => decide("reject")} disabled={Boolean(busy)} className="gap-1"><ShieldX className="h-4 w-4" /> Refuse</Button>
                </div>
              )}

              <div className="rounded-md border p-3">
                <p className="mb-1 text-xs text-muted-foreground">History</p>
                <ul className="space-y-0.5 text-xs">
                  {(detail.history || []).map((h, i) => (
                    <li key={i}>{when(h.at)} · {h.action}{h.by ? ` · ${h.by}` : ""}{h.note ? ` — ${h.note}` : ""}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
