"use client";

// "BADE collects for you" (backend lib/payments/badeCollect.js): a business without its own
// Paystack keys takes online payments through BADE's Paystack. Paystack pays the money straight
// into the business's bank account (usually the next working day); the business pays Paystack's
// usual charge; BADE takes nothing. A bank account whose name matches the business's name turns
// it on at once, up to a monthly limit; BADE staff approval lifts the limit.

import { useEffect, useState } from "react";
import { BadgeCheck, Clock, Landmark, Loader2, PowerOff } from "lucide-react";
import Link from "next/link";
import api from "@/lib/api";
import { confirm } from "@/lib/feedback";
import { useErpBase } from "@/lib/useErpBase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { safeUrl } from "@/lib/security/safeUrl";
import VerifyBusiness from "./VerifyBusiness";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";

const naira = (n) => `₦${Math.round(Number(n) || 0).toLocaleString("en-NG")}`;

export default function BadeCollect({ view, ledgerBanks = [], onChange }) {
  const base = useErpBase();
  const bade = view?.bade || null;
  const on = view?.collector === "bade";
  const [editing, setEditing] = useState(false);
  const [banks, setBanks] = useState(null);
  const [form, setForm] = useState({ bankCode: "", accountNumber: "", bankAccountId: "" });
  const [checked, setChecked] = useState(null); // { accountName, nameMatch }
  const [busy, setBusy] = useState("");

  useEffect(() => {
    if (!editing || banks) return;
    api.get("/api/online-payments/bade/banks").then((r) => (r.ok ? setBanks(r.data?.banks || []) : ErrorMessage(r.data?.error || "Could not load the banks")));
  }, [editing, banks]);

  const verify = async () => {
    setChecked(null);
    if (!form.bankCode || !/^\d{10}$/.test(form.accountNumber.replace(/\s+/g, ""))) return ErrorMessage("Choose the bank and enter the 10-digit account number");
    setBusy("check");
    const r = await api.post("/api/online-payments/bade/resolve", { bankCode: form.bankCode, accountNumber: form.accountNumber });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Paystack couldn't find that account");
    setChecked(r.data);
  };

  const switchOn = async () => {
    if (!form.bankAccountId) return ErrorMessage("Choose the bank account in your books that this money goes into");
    setBusy("on");
    const r = await api.put("/api/online-payments/bade", form);
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not switched on");
    SuccessToast(r.data?.message || "Done");
    setEditing(false);
    setChecked(null);
    onChange?.();
  };

  // what the business owes BADE: refunds BADE pays from its Paystack, and chargebacks
  const payDebt = async (debt) => {
    setBusy(`debt-${debt.id}`);
    const r = await api.post(`/api/online-payments/bade/debts/${debt.id}/pay`, {});
    const url = r.ok ? safeUrl(r.data?.url || "") : "";
    if (url && url !== "#") return window.location.assign(url); // Paystack, then back to the app
    setBusy("");
    ErrorMessage(r.data?.error || r.error || "Could not start the payment");
  };

  const switchOff = async () => {
    if (!(await confirm({ title: "Stop BADE collecting your online payments?", text: "Pay links, saved cards and online checkout stop until you switch it on again.", confirmText: "Stop collecting", danger: true }))) return;
    setBusy("off");
    const r = await api.del("/api/online-payments/bade");
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not switched off");
    SuccessToast(r.data?.message || "Switched off");
    onChange?.();
  };

  return (
    <div className="rounded-lg border p-4 space-y-4">
      <div className="flex items-start gap-3">
        <Landmark className="h-5 w-5 mt-0.5 text-primary" aria-hidden="true" />
        <div className="text-sm">
          <p className="font-medium">Let BADE collect for you</p>
          <p className="text-xs text-muted-foreground mt-1">
            Customers pay through BADE&apos;s Paystack and Paystack pays the money straight into your bank account, usually the next working day.
            You pay Paystack&apos;s usual charge (1.5%, + ₦100 from ₦2,500, at most ₦2,000); BADE takes nothing.
          </p>
          {!bade && view?.limitMonthly > 0 && !view.kyc?.on && (
            <p className="mt-2 text-xs">If the account is in your business name, you can collect up to <b>{naira(view.limitMonthly)} a month</b> before BADE approves it. After that there is no limit.</p>
          )}
        </div>
      </div>

      {/* KYC before collecting (backend lib/payments/kyc.js): shown only while the rules are on */}
      <VerifyBusiness />

      {!bade && view?.settingUp && !editing && (
        <p className="rounded-md bg-muted/40 p-3 text-sm">We&apos;re setting up the bank account you gave at sign-up. This usually takes a few minutes.</p>
      )}

      {bade && !editing && (
        <div className="rounded-md bg-muted/40 p-3 text-sm space-y-1">
          <p className="flex items-center gap-2">
            {on && bade.status === "active" ? <BadgeCheck className="h-4 w-4 text-emerald-600" /> : bade.status === "pending" ? <Clock className="h-4 w-4 text-amber-600" /> : <PowerOff className="h-4 w-4 text-muted-foreground" />}
            <span className="font-medium">
              {on && bade.status === "active" ? "BADE collects your online payments" : bade.status === "pending" ? "Waiting for BADE to approve" : bade.stopped ? "Stopped by BADE" : "Switched off"}
            </span>
          </p>
          <p className="text-xs text-muted-foreground">Paid into {bade.accountName} · {bade.bankName} {bade.accountNumber}</p>
          {bade.stopped && <p className="text-xs text-red-700">BADE has stopped collecting for your business. Please contact BADE support.</p>}
          {bade.pendingChange && (
            <p className="text-xs text-amber-700">
              Waiting for BADE to check a change to {bade.pendingChange.accountName} · {bade.pendingChange.bankName} {bade.pendingChange.accountNumber}. Until then your money keeps going to the account above. To cancel it, set the account above again.
            </p>
          )}
          {bade.status === "pending" && <p className="text-xs text-amber-700">The account name doesn&apos;t match your business name, so BADE checks it first. We&apos;ll let you know.</p>}
          {bade.status === "active" && (bade.approved ? (
            <p className="text-xs text-emerald-700">Approved by BADE: no monthly limit.</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Up to {naira(bade.limitMonthly)} a month until BADE approves your business: {naira(bade.collectedThisMonth)} collected this month, {naira(bade.remainingThisMonth)} left.
            </p>
          ))}
          {bade.status !== "pending" && <Link href={`${base}/My-Money`} className="inline-block text-xs font-medium underline">See what you&apos;ve received →</Link>}
          {(bade.debts || []).length > 0 && (
            <div className="mt-3 space-y-2 border-t pt-3">
              <p className="text-xs font-medium text-red-700">Owed to BADE</p>
              {bade.debts.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>
                    {d.kind === "chargeback" ? "Chargeback" : "Refund"} for payment <span className="font-mono">{d.reference}</span>: <b>{naira(d.amount)}</b>
                    <span className="block text-muted-foreground">
                      {d.kind === "chargeback"
                        ? "The customer's bank took this back through Paystack. Refunds wait until it's paid."
                        : "Pay this, then click Refund on the payment again: BADE refunds the customer from its Paystack."}
                    </span>
                  </span>
                  <Button type="button" size="sm" onClick={() => payDebt(d)} disabled={busy !== ""}>
                    {busy === `debt-${d.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : `Pay ${naira(d.amount)}`}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {editing ? (
        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label>Your bank</Label>
            <Select value={form.bankCode || undefined} onValueChange={(v) => { setForm({ ...form, bankCode: v }); setChecked(null); }}>
              <SelectTrigger><SelectValue placeholder={banks ? "Choose your bank" : "Loading banks…"} /></SelectTrigger>
              <SelectContent className="max-h-72">
                {(banks || []).map((b) => <SelectItem key={b.code} value={b.code}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bc-acct">Account number</Label>
            <div className="flex gap-2">
              <Input id="bc-acct" inputMode="numeric" maxLength={13} value={form.accountNumber} onChange={(e) => { setForm({ ...form, accountNumber: e.target.value }); setChecked(null); }} placeholder="10 digits" />
              <Button type="button" variant="outline" onClick={verify} disabled={busy !== ""}>{busy === "check" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Check"}</Button>
            </div>
            {checked && (
              <p className={`text-xs ${checked.nameMatch ? "text-emerald-700" : "text-amber-700"}`}>
                {checked.accountName}.{" "}
                {checked.nameMatch
                  ? `Matches your business name: it starts at once, up to ${naira(checked.limitMonthly)} a month until BADE approves you.`
                  : bade && bade.status !== "pending"
                    ? "This doesn't match your business name, so BADE will check it first. Your money keeps going to the same account until then."
                    : "This doesn't match your business name, so BADE will check it before it starts."}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>The bank account in your books this money goes into</Label>
            <Select value={form.bankAccountId || undefined} onValueChange={(v) => setForm({ ...form, bankAccountId: v })}>
              <SelectTrigger><SelectValue placeholder="Choose the bank account" /></SelectTrigger>
              <SelectContent>
                {ledgerBanks.map((b) => <SelectItem key={b._id} value={String(b._id)}>{b.NAME || b.name || String(b._id).slice(-6)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={switchOn} disabled={busy !== "" || !checked}>{busy === "on" ? "Setting up with Paystack…" : "Let BADE collect for me"}</Button>
            <Button type="button" variant="ghost" onClick={() => { setEditing(false); setChecked(null); }} disabled={busy !== ""}>Cancel</Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Your admins are emailed whenever this account changes. Refunds and chargebacks are paid from BADE&apos;s Paystack account; BADE then sends you a bill for them, and further refunds wait until it&apos;s paid.
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {!bade?.stopped && <Button type="button" variant={on ? "outline" : "default"} onClick={() => setEditing(true)}>{bade ? "Change bank account" : "Set it up"}</Button>}
          {on && <Button type="button" variant="outline" onClick={switchOff} disabled={busy !== ""} className="gap-2"><PowerOff className="h-4 w-4" />Switch off</Button>}
        </div>
      )}
    </div>
  );
}
