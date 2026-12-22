"use client";

// BADE staff only: connect, change or disconnect a business's OWN Paystack account (backend
// lib/payments/ownPaystack.js). Businesses can't do this themselves; every change is logged and
// the business's admins are told.
//   GET    /api/bade-collect/own?q=                   find a business
//   GET    /api/bade-collect/own/:businessId          what is connected, its books' banks, the log
//   PUT    /api/bade-collect/own/:businessId          { target, publicKey?, secretKey?, bankAccountId?, enabled? }
//   DELETE /api/bade-collect/own/:businessId/:target  disconnect

import { useState } from "react";
import { ArrowLeft, Copy, Loader2, Search, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { confirm } from "@/lib/feedback";

const when = (d) => (d ? new Date(d).toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
const NAMES = { collections: "Online payments", payouts: "Salary and expense payouts" };

function Account({ biz, target, onSaved }) {
  const a = biz[target];
  const collections = target === "collections";
  const [form, setForm] = useState({ publicKey: a.publicKey || "", secretKey: "", bankAccountId: a.bankAccountId || "", enabled: a.connected ? a.enabled === true : true });
  const [busy, setBusy] = useState("");
  const locked = !collections && !a.available;

  const save = async () => {
    if (!a.connected && !form.secretKey.trim()) return ErrorMessage("Enter the business's Paystack secret key");
    if (!form.bankAccountId) return ErrorMessage("Choose the bank account in the business's books");
    setBusy("save");
    const r = await api.put(`/api/bade-collect/own/${biz.businessId}`, {
      target,
      secretKey: form.secretKey.trim() || undefined,
      bankAccountId: form.bankAccountId,
      ...(collections ? { publicKey: form.publicKey.trim(), enabled: form.enabled } : {}),
    });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not saved");
    SuccessToast("Saved");
    onSaved(r.data);
  };
  const disconnect = async () => {
    const effect = collections ? "Cards saved on that account can no longer be charged, and payouts that use it stop." : "Payouts then use the online payments account, if one is connected.";
    if (!(await confirm({ title: `Disconnect ${biz.companyName}'s own Paystack account (${NAMES[target].toLowerCase()})?`, text: effect, confirmText: "Disconnect", danger: true }))) return;
    setBusy("remove");
    const r = await api.del(`/api/bade-collect/own/${biz.businessId}/${target}`);
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not disconnected");
    SuccessToast("Disconnected");
    onSaved(r.data);
  };

  return (
    <section className="space-y-4 rounded-lg border p-4" aria-label={NAMES[target]}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-medium">{NAMES[target]}</h3>
        <Badge variant={a.connected ? "default" : "secondary"}>{a.connected ? `Connected (${a.mode || "unknown"})` : "Not connected"}</Badge>
        {a.keyEnd && <span className="text-xs text-muted-foreground">key ends {a.keyEnd}</span>}
      </div>
      <p className="text-xs text-muted-foreground">
        {collections
          ? biz.badeCollects
            ? "BADE collects for this business, so customers' payments keep going through BADE. This account is then used for payouts only."
            : "Customers pay into this account. Payouts use it too, unless a separate account is connected below."
          : locked
            ? "This business doesn't have the Payroll payouts app, so a separate payouts account can't be added."
            : "Optional: a separate account for salaries and expenses."}
      </p>
      {!locked && (
        <div className="grid gap-3">
          {collections && (
            <div className="space-y-1.5">
              <Label htmlFor={`${target}-pk`}>Public key</Label>
              <Input id={`${target}-pk`} placeholder="pk_live_…" autoComplete="off" value={form.publicKey} onChange={(e) => setForm({ ...form, publicKey: e.target.value })} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor={`${target}-sk`}>Secret key</Label>
            <Input id={`${target}-sk`} type="password" autoComplete="new-password" placeholder={a.connected ? "Saved. Enter a new one only to replace it" : "sk_live_…"} value={form.secretKey} onChange={(e) => setForm({ ...form, secretKey: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Bank account in the business&apos;s books</Label>
            <Select value={form.bankAccountId || undefined} onValueChange={(v) => setForm({ ...form, bankAccountId: v })}>
              <SelectTrigger aria-label="Bank account in the business's books"><SelectValue placeholder="Choose the bank account" /></SelectTrigger>
              <SelectContent>{(biz.ledgerBanks || []).map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
            </Select>
            {biz.banksProblem && <p className="text-xs text-destructive">{biz.banksProblem}</p>}
          </div>
          {collections && (
            <div className="flex items-center gap-3">
              <Switch id="own-on" checked={form.enabled} onCheckedChange={(v) => setForm({ ...form, enabled: v })} />
              <Label htmlFor="own-on">Customers can pay online</Label>
            </div>
          )}
          {collections && a.webhookUrl && (
            <div className="space-y-1.5">
              <Label htmlFor="own-hook">Webhook URL for their Paystack dashboard</Label>
              <div className="flex gap-2">
                <Input id="own-hook" readOnly value={a.webhookUrl} className="font-mono text-xs" />
                <Button type="button" variant="outline" size="icon" aria-label="Copy webhook URL" onClick={() => { navigator.clipboard?.writeText(a.webhookUrl); SuccessToast("Copied"); }}><Copy className="h-4 w-4" /></Button>
              </div>
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {!locked && <Button type="button" onClick={save} disabled={busy !== ""}>{busy === "save" ? "Checking with Paystack…" : a.connected ? "Save changes" : "Connect"}</Button>}
        {a.connected && <Button type="button" variant="outline" className="gap-2" onClick={disconnect} disabled={busy !== ""}><Trash2 className="h-4 w-4" />Disconnect</Button>}
      </div>
    </section>
  );
}

function TopUp({ biz, onSaved }) {
  const t = biz.topUp;
  const [form, setForm] = useState({ bankName: t?.bankName || "", accountNumber: t?.accountNumber || "", accountName: t?.accountName || "" });
  const [busy, setBusy] = useState(false);
  const save = async (remove = false) => {
    setBusy(true);
    const r = await api.put(`/api/bade-collect/own/${biz.businessId}/top-up`, remove ? { remove: true } : form);
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not saved");
    SuccessToast(remove ? "Removed" : "Saved");
    onSaved(r.data);
  };
  return (
    <section className="space-y-3 rounded-lg border p-4" aria-label="Top-up account">
      <div>
        <h3 className="font-medium">Top-up account</h3>
        <p className="text-xs text-muted-foreground">Where the business sends money to fund its own Paystack balance before paying salaries or expenses. Copy it from the business&apos;s Paystack dashboard (Balance → Top up).</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5"><Label htmlFor="tu-bank">Bank</Label><Input id="tu-bank" value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="tu-number">Account number</Label><Input id="tu-number" inputMode="numeric" maxLength={13} value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="tu-name">Account name</Label><Input id="tu-name" value={form.accountName} onChange={(e) => setForm({ ...form, accountName: e.target.value })} /></div>
      </div>
      <div className="flex gap-2">
        <Button type="button" onClick={() => save(false)} disabled={busy}>{busy ? "Saving…" : "Save top-up account"}</Button>
        {t && <Button type="button" variant="outline" onClick={() => save(true)} disabled={busy}>Remove</Button>}
      </div>
    </section>
  );
}

export default function OwnPaystack() {
  const [q, setQ] = useState("");
  const [found, setFound] = useState(null);
  const [biz, setBiz] = useState(null);
  const [version, setVersion] = useState(0); // a saved change starts the forms afresh
  const [busy, setBusy] = useState("");

  const search = async (e) => {
    e.preventDefault();
    if (q.trim().length < 2) return ErrorMessage("Type at least 2 letters");
    setBusy("search");
    const r = await api.get(`/api/bade-collect/own?q=${encodeURIComponent(q.trim())}`);
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Could not search");
    setFound(r.data?.businesses || []);
  };
  const open = async (id) => {
    setBusy(id);
    const r = await api.get(`/api/bade-collect/own/${id}`);
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Could not open the business");
    setBiz(r.data);
  };
  const saved = (data) => {
    setBiz(data);
    setVersion((v) => v + 1);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>A business&apos;s own Paystack account</CardTitle>
        <CardDescription>Only BADE staff can connect or change one. Every change is logged, and the business&apos;s admins are told.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!biz ? (
          <>
            <form onSubmit={search} className="flex max-w-md gap-2">
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Business name or email" aria-label="Business name or email" />
              <Button type="submit" disabled={busy !== ""} className="gap-2">{busy === "search" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}Find</Button>
            </form>
            {found && !found.length && <p className="text-sm text-muted-foreground">No business matches.</p>}
            {found && found.length > 0 && (
              <ul className="divide-y rounded-md border">
                {found.map((b) => (
                  <li key={b.businessId} className="flex flex-wrap items-center justify-between gap-2 p-3">
                    <div className="min-w-0 text-sm">
                      <p className="font-medium">{b.companyName}</p>
                      <p className="text-xs text-muted-foreground">{b.email}{b.collections || b.payouts ? " · own Paystack connected" : ""}</p>
                    </div>
                    <Button type="button" size="sm" variant="outline" disabled={busy !== ""} onClick={() => open(b.businessId)}>{busy === b.businessId ? <Loader2 className="h-4 w-4 animate-spin" /> : "Open"}</Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" size="sm" variant="ghost" className="gap-1" onClick={() => setBiz(null)}><ArrowLeft className="h-4 w-4" />Back</Button>
              <p className="font-medium">{biz.companyName} <span className="text-xs font-normal text-muted-foreground">{biz.email}</span></p>
            </div>
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <Account key={`c-${biz.businessId}-${version}`} biz={biz} target="collections" onSaved={saved} />
              <Account key={`p-${biz.businessId}-${version}`} biz={biz} target="payouts" onSaved={saved} />
            </div>
            <TopUp key={`t-${biz.businessId}-${version}`} biz={biz} onSaved={saved} />
            <div>
              <h3 className="mb-2 text-sm font-medium">Changes</h3>
              {!biz.log?.length ? (
                <p className="text-sm text-muted-foreground">No changes recorded yet.</p>
              ) : (
                <ul className="divide-y rounded-md border text-sm">
                  {biz.log.map((l, i) => (
                    <li key={`${l.at}-${i}`} className="flex flex-wrap justify-between gap-2 p-2.5">
                      <span>{NAMES[l.target] || l.target}: {l.action}{l.mode ? ` (${l.mode})` : ""}{l.keyEnd ? `, new key ends ${l.keyEnd}` : ""}</span>
                      <span className="text-xs text-muted-foreground">{l.by} · {when(l.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
