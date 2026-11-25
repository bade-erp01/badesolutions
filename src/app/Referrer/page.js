"use client";

// BADE referral partners (backend lib/referrals.js). No password: the partner asks for a sign-in
// link by email (POST /api/v1/referrers/link), the link (?t=…, 2 hours) opens their page:
//   GET /api/v1/referrers/me      code, link, referrals and earnings      (x-referrer-token)
//   GET /api/v1/referrers/banks   PUT /api/v1/referrers/bank { bankCode, bankName, accountNumber, confirmName? }

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Check, Copy, Landmark, Loader2, Mail } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (d) => (d ? new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "");
const STATUS = { pending: "Waiting", sending: "Being paid", paid: "Paid", failed: "Payout failed: we'll retry", void: "Not counted" };

function RequestLink() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await api.post("/api/v1/referrers/link", { email });
    setBusy(false);
    setMsg(r.ok ? r.data?.message : r.error || "Please try again.");
  };
  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>BADE referral partners</CardTitle>
        <CardDescription>Enter the email you applied with and we&apos;ll send you a sign-in link.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={send} className="space-y-3">
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          <Button type="submit" className="w-full" disabled={busy}>{busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Mail className="mr-1 h-4 w-4" />}Email me a sign-in link</Button>
          {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
        </form>
      </CardContent>
    </Card>
  );
}

function BankForm({ token, onSaved }) {
  const [banks, setBanks] = useState(null);
  const [form, setForm] = useState({ bankCode: "", accountNumber: "" });
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    api.get("/api/v1/referrers/banks", { headers: { "x-referrer-token": token } }).then((r) => setBanks(r.ok ? r.data?.banks || [] : []));
  }, [token]);
  const save = async (confirmName) => {
    setBusy(true);
    setError("");
    const bank = (banks || []).find((b) => b.code === form.bankCode);
    const r = await api.put("/api/v1/referrers/bank", { ...form, bankName: bank?.name || "", confirmName }, { headers: { "x-referrer-token": token } });
    setBusy(false);
    if (!r.ok) return setError(r.error || r.data?.error || "The account couldn't be saved");
    if (r.data?.needsConfirmation) return setConfirm(r.data);
    setConfirm(null);
    onSaved();
  };
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="ref-bank">Bank</Label>
          <select id="ref-bank" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.bankCode} onChange={(e) => { setForm((f) => ({ ...f, bankCode: e.target.value })); setConfirm(null); }}>
            <option value="">{banks ? "Choose your bank" : "Loading banks…"}</option>
            {(banks || []).map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="ref-acct">Account number</Label>
          <Input id="ref-acct" inputMode="numeric" maxLength={10} value={form.accountNumber} onChange={(e) => { setForm((f) => ({ ...f, accountNumber: e.target.value.replace(/\D/g, "") })); setConfirm(null); }} />
        </div>
      </div>
      {confirm && <p className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-800"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{confirm.message}</p>}
      {error && <p className="text-sm text-rose-600">{error}</p>}
      {confirm ? (
        <Button variant="destructive" onClick={() => save(true)} disabled={busy}>It&apos;s my account: save it</Button>
      ) : (
        <Button onClick={() => save(false)} disabled={busy || !form.bankCode || form.accountNumber.length !== 10}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Check and save</Button>
      )}
    </div>
  );
}

function Dashboard({ token }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [editBank, setEditBank] = useState(false);
  const load = useCallback(async () => {
    const r = await api.get("/api/v1/referrers/me", { headers: { "x-referrer-token": token } });
    if (r.ok) setData(r.data);
    else setError(r.error || r.data?.error || "This link isn't valid.");
  }, [token]);
  useEffect(() => { load(); }, [load]);

  if (error) return (<div className="space-y-4"><p className="text-center text-sm text-rose-600">{error}</p><RequestLink /></div>);
  if (!data) return <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>;
  const copy = async () => { try { await navigator.clipboard.writeText(data.link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ } };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Hello {data.name}</h1>
        <p className="text-sm text-muted-foreground">You earn {Math.round(data.terms.rate * 100)}% of each business&apos;s first payment (before VAT), less {Math.round(data.terms.whtRate * 100)}% withholding tax, paid {data.terms.holdDays} days after it pays.</p>
      </div>
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Your code</p>
            <p className="text-xl font-bold tracking-wider">{data.code}</p>
            <p className="break-all text-xs text-muted-foreground">{data.link}</p>
          </div>
          <Button variant="outline" onClick={copy}>{copied ? <Check className="mr-1 h-4 w-4" /> : <Copy className="mr-1 h-4 w-4" />}{copied ? "Copied" : "Copy link"}</Button>
        </CardContent>
      </Card>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Businesses signed up", data.totals.signups], ["Paid", data.totals.paidBusinesses], ["Earned (after tax)", naira(data.totals.earned)], ["Paid to you", naira(data.totals.paid)]].map(([l, v]) => (
          <Card key={l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="text-lg font-semibold">{v}</p></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Landmark className="h-4 w-4" /> Where we pay you</CardTitle>
        </CardHeader>
        <CardContent>
          {data.bank && !editBank ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>{data.bank.bankName} ••••{data.bank.accountEnd} · {data.bank.accountName}</span>
              <Button size="sm" variant="outline" onClick={() => setEditBank(true)}>Change</Button>
            </div>
          ) : (
            <BankForm token={token} onSaved={() => { setEditBank(false); load(); }} />
          )}
          {!data.bank && data.totals.waiting > 0 && <p className="mt-2 text-sm text-amber-700">{naira(data.totals.waiting)} is waiting for your bank account.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Your referrals</CardTitle></CardHeader>
        <CardContent className="divide-y">
          {data.referrals.length === 0 && <p className="py-4 text-sm text-muted-foreground">No businesses have signed up with your code yet.</p>}
          {data.referrals.map((r, i) => (
            <div key={i} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div>
                <p className="font-medium">{r.business}</p>
                <p className="text-xs text-muted-foreground">Signed up {day(r.signedUpAt)}</p>
              </div>
              {r.commission ? (
                <div className="text-right">
                  <p className="font-semibold">{naira(r.commission.net)}</p>
                  <p className="text-xs text-muted-foreground">{naira(r.commission.gross)} less {naira(r.commission.wht)} tax</p>
                  <Badge variant="secondary" className="mt-1">{STATUS[r.commission.status] || r.commission.status}{r.commission.status === "pending" ? ` · from ${day(r.commission.payableAt)}` : ""}</Badge>
                </div>
              ) : <Badge variant="outline">Not paid yet</Badge>}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function ReferrerInner() {
  const token = useSearchParams().get("t") || "";
  return <div className="mx-auto w-full max-w-4xl p-4 py-10 sm:p-8">{token ? <Dashboard token={token} /> : <RequestLink />}</div>;
}

export default function ReferrerPage() {
  return (
    <Suspense fallback={null}>
      <ReferrerInner />
    </Suspense>
  );
}
