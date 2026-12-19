"use client";

// Before salaries or an expense are paid from the business's OWN Paystack balance: what the
// payment needs, the balance now, what is short, and where to send the money (backend
// lib/payroll/funding.js). BADE never holds it: the business transfers from its bank to its own
// Paystack account. "Record in your books" posts that transfer (POST /api/bank-accounts/transfer)
// from the bank it came from to the business's Paystack bank account.
//   funding: { needed, fees, balance, short, enough, topUp: { bankName, accountNumber, accountName } | null, problem? }

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Copy, Loader2, RefreshCw } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorMessage, SuccessToast } from "../../../Functions/Mics";

const naira = (v) => `₦${(Number(v) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const today = () => new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10); // Lagos

export default function FundPaystack({ funding, paystackBank, canRecord, onCheck, checking }) {
  const [open, setOpen] = useState(false);
  const [banks, setBanks] = useState([]);
  const [form, setForm] = useState({ from: "", amount: "", date: today() });
  const [busy, setBusy] = useState(false);
  if (!funding) return null;
  const f = funding;
  const t = f.topUp;

  const copy = () => {
    navigator.clipboard?.writeText(t.accountNumber).then(() => SuccessToast("Account number copied"), () => {});
  };
  const openRecord = async () => {
    setForm({ from: "", amount: String(f.short || ""), date: today() });
    setOpen(true);
    const r = await api.get("/api/Bank/Accounts");
    if (r.ok && Array.isArray(r.data)) setBanks(r.data.filter((b) => !b.inactive && String(b._id) !== String(paystackBank?.id)));
    else ErrorMessage(r.data?.error || r.error || "Could not load your bank accounts");
  };
  const record = async () => {
    if (!form.from) return ErrorMessage("Choose the bank account the money came from");
    if (!(Number(form.amount) > 0)) return ErrorMessage("Enter the amount you sent");
    setBusy(true);
    const r = await api.post("/api/bank-accounts/transfer", {
      from: form.from,
      to: paystackBank.id,
      amount: Number(form.amount),
      date: form.date,
      reference: `PSTOPUP-${form.date.replace(/-/g, "")}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      note: "Paystack balance top-up",
    }, { headers: { "Idempotency-Key": `pstopup-${crypto.randomUUID()}` } });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not recorded");
    SuccessToast(`Recorded: ${naira(form.amount)} moved to ${paystackBank.name} in your books`);
    setOpen(false);
  };

  return (
    <div className={`rounded-lg border p-4 text-sm ${f.enough ? "border-emerald-200 bg-emerald-50/50" : "border-amber-300 bg-amber-50/60"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid grid-cols-3 gap-4">
          <div><p className="text-xs text-muted-foreground">Needed</p><p className="font-semibold tabular-nums">{naira(f.needed)}</p></div>
          <div><p className="text-xs text-muted-foreground">In your Paystack</p><p className="font-semibold tabular-nums">{f.balance === null ? "—" : naira(f.balance)}</p></div>
          <div><p className="text-xs text-muted-foreground">Short</p><p className={`font-semibold tabular-nums ${f.short > 0 ? "text-amber-800" : ""}`}>{f.short === null ? "—" : naira(f.short)}</p></div>
        </div>
        <Button type="button" size="sm" variant="outline" className="gap-2" onClick={onCheck} disabled={checking}>
          {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Check balance
        </Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Includes about {naira(f.fees)} of Paystack transfer fees.</p>

      {f.problem && <p className="mt-3 flex items-start gap-2 text-red-700"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{f.problem}</p>}
      {f.enough && <p className="mt-3 flex items-center gap-2 text-emerald-800"><CheckCircle2 className="h-4 w-4" />Your Paystack balance is enough.</p>}

      {f.short > 0 && (
        <div className="mt-3 space-y-2">
          <p className="font-medium">Fund your Paystack balance with {naira(f.short)}</p>
          {t ? (
            <div className="rounded-md border bg-background p-3">
              <p className="text-xs text-muted-foreground">Transfer from your bank to your own Paystack account:</p>
              <p className="mt-1 flex flex-wrap items-center gap-2">
                <span className="font-mono text-base font-semibold">{t.accountNumber}</span>
                <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={copy} aria-label="Copy account number"><Copy className="h-3.5 w-3.5" /></Button>
              </p>
              <p>{t.bankName} · {t.accountName}</p>
            </div>
          ) : (
            <p className="text-muted-foreground">In your Paystack dashboard, go to Balance → Top up and follow the steps there. Ask BADE support to add your top-up account here to make this quicker.</p>
          )}
          <p className="text-xs text-muted-foreground">The money stays in your own Paystack account until you pay. It usually shows within minutes: then click Check balance.</p>
          {canRecord && paystackBank && (
            <Button type="button" size="sm" variant="secondary" onClick={openRecord}>Record the top-up in your books</Button>
          )}
        </div>
      )}

      <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record the top-up in your books</DialogTitle>
            <DialogDescription>Moves the amount from the bank it came from to {paystackBank?.name} in your books. It doesn&apos;t move any money.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="fund-from">From</Label>
              <select id="fund-from" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })}>
                <option value="">Choose the bank account</option>
                {banks.map((b) => <option key={b._id} value={b._id}>{b.NAME} ({naira(b.Balance)})</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="fund-amount">Amount sent (₦)</Label>
                <Input id="fund-amount" type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fund-date">Date</Label>
                <Input id="fund-date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
            <Button onClick={record} disabled={busy}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Record it</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
