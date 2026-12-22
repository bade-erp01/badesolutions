"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ExternalLink, Loader2, RefreshCw, X } from "lucide-react";
import api from "@/lib/api";
import { useUser } from "@/components/UserProvider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { confirm } from "@/lib/feedback";

const day = (value) => value ? new Date(value).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "";
const money = (value) => `₦${(Number(value) || 0).toLocaleString("en-NG")}`;

function CampaignApplications() {
  const [status, setStatus] = useState("requested");
  const [rows, setRows] = useState(null);
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    setRows(null);
    const r = await api.get(`/api/bade/ad-campaign-requests?status=${status}`);
    if (r.ok) setRows(r.data?.requests || []);
    else { ErrorMessage(r.data?.error || r.error || "Could not load ad campaigns."); setRows([]); }
  }, [status]);
  useEffect(() => { load(); }, [load]);
  const decide = async (campaign, decision) => {
    setBusy(`${decision}-${campaign.id}`);
    const r = await api.post(`/api/bade/ad-campaign-requests/${campaign.businessId}/${campaign.id}/${decision}`, { note: notes[campaign.id] || "" });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Could not update campaign request.");
    SuccessToast(decision === "approve" ? `Approved. ${campaign.business} can now pay ${money(campaign.amount)}.` : "Campaign request rejected.");
    load();
  };
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <CardTitle className="text-base">Paid campaign requests</CardTitle>
          <CardDescription>Approve the products and duration first. Approval unlocks checkout; ads do not run until payment succeeds.</CardDescription>
        </div>
        <div className="flex flex-wrap gap-1">
          {[ ["requested", "Needs review"], ["approved_unpaid", "Awaiting payment"], ["paid", "Paid"], ["rejected", "Rejected"], ["all", "All"] ].map(([value, label]) => (
            <Button key={value} size="sm" variant={status === value ? "default" : "outline"} onClick={() => setStatus(value)}>{label}</Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="divide-y">
        {!rows && <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>}
        {rows && rows.length === 0 && <p className="py-4 text-sm text-muted-foreground">No campaign requests in this view.</p>}
        {(rows || []).map((campaign) => (
          <article key={`${campaign.businessId}-${campaign.id}`} className="grid gap-3 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(240px,0.8fr)]">
            <div className="space-y-1 text-sm">
              <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{campaign.productName}</h3><Badge variant={campaign.status === "paid" ? "default" : campaign.status === "rejected" ? "destructive" : "secondary"}>{campaign.status}</Badge></div>
              {campaign.products?.length > 0 && (
                <ul className="flex flex-wrap gap-2 py-1">
                  {campaign.products.map((p) => (
                    <li key={p.storeProductId} className="flex items-center gap-2 rounded-md border py-1 pl-1 pr-2 text-xs">
                      {p.image ? <img src={p.image} alt="" className="h-8 w-8 rounded object-cover" /> : <span className="h-8 w-8 rounded bg-muted" />}
                      {p.name}
                    </li>
                  ))}
                </ul>
              )}
              <p>{campaign.business} · {campaign.days} day{campaign.days === 1 ? "" : "s"} · <strong>{money(campaign.amount)}</strong></p>
              <p className="text-xs text-muted-foreground">{campaign.email} · {campaign.storeName}</p>
              {campaign.storeUrl && <a className="inline-flex items-center gap-1 text-xs text-primary hover:underline" href={campaign.storeUrl} target="_blank" rel="noreferrer">Visit store <ExternalLink className="h-3 w-3" /></a>}
              {campaign.reviewNote && <p className="text-xs text-muted-foreground">Review note: {campaign.reviewNote}</p>}
            </div>
            {campaign.status === "requested" && (
              <div className="space-y-2">
                <label className="block text-xs font-medium" htmlFor={`campaign-review-${campaign.id}`}>Review note</label>
                <textarea id={`campaign-review-${campaign.id}`} rows={2} maxLength={1000} value={notes[campaign.id] || ""} onChange={(e) => setNotes((old) => ({ ...old, [campaign.id]: e.target.value }))} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="Optional note for advertiser" />
                <div className="flex gap-2">
                  <Button size="sm" disabled={Boolean(busy)} onClick={() => decide(campaign, "approve")}>{busy === `approve-${campaign.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />}Approve · payment next</Button>
                  <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => decide(campaign, "reject")}><X className="mr-1 h-4 w-4" />Reject</Button>
                </div>
              </div>
            )}
          </article>
        ))}
      </CardContent>
    </Card>
  );
}

export default function BadeAdsPage() {
  const { user: session } = useUser() || {};
  const [status, setStatus] = useState("requested");
  const [rows, setRows] = useState(null);
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setRows(null);
    const r = await api.get(`/api/bade/ad-host-requests?status=${status}`);
    if (r.ok) setRows(r.data?.requests || []);
    else {
      ErrorMessage(r.data?.error || r.error || "Could not load ad-hosting requests.");
      setRows([]);
    }
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const decide = async (row, decision) => {
    if (decision === "reject" && !String(notes[row.businessId] || "").trim() && !(await confirm({ title: `Reject ${row.business}'s request without a note?`, confirmText: "Reject", danger: true }))) return;
    setBusy(`${decision}-${row.businessId}`);
    const r = await api.post(`/api/bade/ad-host-requests/${row.businessId}/${decision}`, { note: notes[row.businessId] || "" });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Could not update this request.");
    SuccessToast(decision === "approve" ? `${row.business} approved to host ads.` : `${row.business}'s request rejected.`);
    load();
  };

  if (session?.user?.isDev !== true) return <p className="p-6 text-sm text-muted-foreground">This page is for BADE staff.</p>;

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Ad-hosting requests</h1>
          <p className="text-sm text-muted-foreground">Review businesses asking to host sponsored products on their storefront.</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={load} disabled={!rows} aria-label="Refresh requests"><RefreshCw className="h-4 w-4" /></Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[ ["requested", "Waiting review"], ["approved", "Approved"], ["rejected", "Not approved"], ["all", "All"] ].map(([value, label]) => (
          <Button key={value} type="button" size="sm" variant={status === value ? "default" : "outline"} onClick={() => setStatus(value)}>{label}</Button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Publisher applications</CardTitle>
          <CardDescription>Review against BADE’s current store-partner criteria. Approval allows the business to opt in; it does not automatically show ads.</CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          {!rows && <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading requests…</p>}
          {rows && rows.length === 0 && <p className="py-4 text-sm text-muted-foreground">No requests in this view.</p>}
          {(rows || []).map((row) => (
            <article key={row.businessId} className="grid gap-4 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.8fr)]">
              <div className="min-w-0 space-y-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{row.business}</h2>
                  <Badge variant={row.status === "approved" ? "default" : row.status === "rejected" ? "destructive" : "secondary"}>{row.status}</Badge>
                  <Badge variant={row.active ? "outline" : "destructive"}>{row.active ? "Active account" : "Inactive account"}</Badge>
                </div>
                <p className="text-muted-foreground">{row.email}{row.phone ? ` · ${row.phone}` : ""}</p>
                <p className="text-muted-foreground">Store: {row.storeName || "not named"}{row.plan ? ` · ${row.plan}` : ""} · applied {day(row.appliedAt)}</p>
                {row.storeUrl && <a className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline" href={row.storeUrl} target="_blank" rel="noreferrer">Visit storefront <ExternalLink className="h-3 w-3" /></a>}
                {row.requestNote && <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted/50 p-3">{row.requestNote}</p>}
                {row.reviewNote && <p className="mt-2 text-xs text-muted-foreground">Previous review: {row.reviewNote}</p>}
              </div>
              {row.status === "requested" && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium" htmlFor={`review-${row.businessId}`}>Review note</label>
                  <textarea id={`review-${row.businessId}`} rows={3} maxLength={1000} value={notes[row.businessId] || ""} onChange={(e) => setNotes((old) => ({ ...old, [row.businessId]: e.target.value }))} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="Optional note for the business" />
                  <div className="flex gap-2">
                    <Button type="button" size="sm" disabled={Boolean(busy) || !row.active} title={!row.active ? "Inactive businesses cannot be approved" : undefined} onClick={() => decide(row, "approve")}>{busy === `approve-${row.businessId}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />}Approve</Button>
                    <Button type="button" size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => decide(row, "reject")}><X className="mr-1 h-4 w-4" />Reject</Button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </CardContent>
      </Card>
      <CampaignApplications />
    </div>
  );
}