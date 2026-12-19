"use client";

// "Pay with Paystack" on an approved expense (backend: controllers/expensePayouts.js,
// lib/expenses/payouts.js). Administrators and the CFO, when the business's Paystack is set up.
// The account number is checked with Paystack and its name confirmed before anything is sent; the
// transfer leaves the business's Paystack balance. The status shows on the expense afterwards.

import { useEffect, useState } from "react";
import { Check, ChevronsUpDown, Loader2, RefreshCw, Send, ShieldCheck, AlertTriangle } from "lucide-react";
import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { SuccessToast } from "../../../Functions/Mics";
import FundPaystack from "./FundPaystack";

const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const STATUS = {
  success: { label: "Paid through Paystack", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  failed: { label: "Transfer failed", className: "bg-red-100 text-red-800 border-red-200" },
  reversed: { label: "Transfer reversed", className: "bg-red-100 text-red-800 border-red-200" },
};
const statusOf = (s) => STATUS[s] || { label: "Transfer on its way", className: "bg-amber-100 text-amber-800 border-amber-200" };

export default function ExpensePaystackPay({ expenseId, expenseStatus, user }) {
  const canPay = user?.isAdmin === true || user?.isCFO === true;
  const [info, setInfo] = useState(null);
  const [open, setOpen] = useState(false);
  const [banks, setBanks] = useState([]);
  const [bankOpen, setBankOpen] = useState(false);
  const [bank, setBank] = useState(null); // { code, name }
  const [accountNumber, setAccountNumber] = useState("");
  const [resolved, setResolved] = useState(null); // { accountName }
  const [step, setStep] = useState("account"); // account → confirm
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    const r = await api.get(`/api/expenses/${expenseId}/payout`);
    if (r.ok) setInfo(r.data);
  };

  useEffect(() => {
    if (!canPay || expenseStatus !== "Approved") return;
    load();
  }, [expenseId, expenseStatus, canPay]);

  if (!canPay || expenseStatus !== "Approved" || !info) return null;
  const p = info.payout;
  // the business's own Paystack balance must cover it first (backend lib/payroll/funding.js)
  const short = Boolean(info.funding && !info.funding.enough && info.funding.balance !== null);
  const canStart = info.ready && (!p || p.canRetry) && !short;

  const start = async () => {
    setError("");
    setResolved(null);
    setStep("account");
    setAccountNumber(info.prefill?.accountNumber || "");
    setBank(null);
    setOpen(true);
    if (!banks.length) {
      const r = await api.get("/api/expenses/payout/banks");
      if (r.ok && Array.isArray(r.data?.banks)) {
        setBanks(r.data.banks);
        // the bank written on the expense, if it matches one of Paystack's
        const want = String(info.prefill?.bankName || "").trim().toLowerCase();
        const hit = want && r.data.banks.find((b) => b.name.toLowerCase() === want || b.name.toLowerCase().startsWith(want));
        if (hit) setBank(hit);
      } else setError(r.data?.error || r.error || "Could not load the banks from Paystack.");
    }
  };

  const check = async () => {
    setError("");
    setBusy("check");
    const r = await api.post("/api/expenses/payout/resolve", { bankCode: bank?.code, accountNumber });
    setBusy("");
    if (!r.ok) return setError(r.data?.error || r.error || "Paystack couldn't check that account.");
    setResolved(r.data);
    setStep("confirm");
  };

  const pay = async () => {
    setError("");
    setBusy("pay");
    const r = await api.post(`/api/expenses/${expenseId}/payout`, { bankCode: bank.code, bankName: bank.name, accountNumber, accountName: resolved.accountName });
    setBusy("");
    if (!r.ok) {
      setError(r.data?.error || r.error || "The payment was not sent.");
      load();
      return;
    }
    setInfo(r.data);
    setOpen(false);
    SuccessToast(r.data.payout?.status === "success" ? "Paid" : "The payment is on its way. Its status shows on the expense.");
  };

  const refresh = async () => {
    setBusy("refresh");
    const r = await api.post(`/api/expenses/${expenseId}/payout/refresh`, {});
    setBusy("");
    if (r.ok) setInfo(r.data);
  };

  const moves = info.approvedBank && info.paystackBank && info.approvedBank.id !== info.paystackBank.id;

  return (
    <div className="rounded-lg border p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">Pay the payee through Paystack</p>
          {!info.ready && <p className="text-sm text-muted-foreground">{info.problem}</p>}
          {info.ready && !p && <p className="text-sm text-muted-foreground">Sends {naira(info.amount)} from your Paystack balance to the payee&apos;s bank account.</p>}
        </div>
        {canStart && (
          <Button onClick={start} className="bg-emerald-600 hover:bg-emerald-700">
            <Send className="h-4 w-4" /> {p ? "Pay again" : "Pay with Paystack"}
          </Button>
        )}
      </div>

      {info.ready && (!p || p.canRetry) && info.funding && (
        <FundPaystack funding={info.funding} paystackBank={info.paystackBank} canRecord={canPay} checking={busy === "check"} onCheck={async () => { setBusy("check"); await load(); setBusy(""); }} />
      )}

      {p && (
        <div className="rounded-md bg-muted/40 p-3 text-sm space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={statusOf(p.status).className}>{statusOf(p.status).label}</Badge>
            <span className="font-medium">{naira(p.amount)}</span>
            {p.account && <span className="text-muted-foreground">to {p.account.accountName} · {p.account.bankName} ••••{p.account.accountEnd}</span>}
          </div>
          {p.reason && ["failed", "reversed"].includes(p.status) && <p className="text-red-700">{p.reason}</p>}
          {["failed", "reversed"].includes(p.status) && (
            <p className="text-xs text-muted-foreground">The expense is still recorded as paid from {info.approvedBank?.name || "its bank account"}. Pay it again, or reverse the expense.</p>
          )}
          <p className="text-xs text-muted-foreground">Started by {p.startedByName || "—"}{p.attempt > 1 ? ` · attempt ${p.attempt}` : ""}</p>
          {!["success", "failed", "reversed"].includes(p.status) && (
            <Button size="sm" variant="outline" onClick={refresh} disabled={busy === "refresh"}>
              {busy === "refresh" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Check status
            </Button>
          )}
        </div>
      )}

      <Dialog open={open} onOpenChange={(v) => { if (!busy) setOpen(v); }}>
        <DialogContent className="sm:max-w-md" showCloseButton={!busy}>
          <DialogHeader>
            <DialogTitle>Pay {naira(info.amount)} with Paystack</DialogTitle>
            <DialogDescription>
              From your Paystack balance{info.paystackBank ? ` (${info.paystackBank.name} in your books)` : ""} to {info.payee || "the payee"}&apos;s bank account. Paystack charges about {naira(info.fee)} for the transfer.
            </DialogDescription>
          </DialogHeader>

          {step === "account" ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Bank</Label>
                <Popover open={bankOpen} onOpenChange={setBankOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" role="combobox" className="w-full justify-between font-normal" disabled={!banks.length}>
                      {bank ? bank.name : banks.length ? "Choose the bank" : "Loading banks…"}
                      <ChevronsUpDown className="h-4 w-4 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="p-0 w-[--radix-popover-trigger-width]">
                    <Command>
                      <CommandInput placeholder="Search banks…" />
                      <CommandList>
                        <CommandEmpty>No bank found.</CommandEmpty>
                        <CommandGroup>
                          {banks.map((b) => (
                            <CommandItem key={b.code} value={b.name} onSelect={() => { setBank(b); setBankOpen(false); }}>
                              <Check className={cn("h-4 w-4", bank?.code === b.code ? "opacity-100" : "opacity-0")} /> {b.name}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                {info.prefill?.bankName && !bank && <p className="text-xs text-muted-foreground">On the expense: {info.prefill.bankName}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acct">Account number</Label>
                <Input id="acct" inputMode="numeric" maxLength={10} value={accountNumber} onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="10 digits" />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-md border bg-emerald-50 p-3 text-sm">
                <p className="flex items-center gap-2 font-medium text-emerald-900"><ShieldCheck className="h-4 w-4" /> {resolved?.accountName}</p>
                <p className="text-emerald-900/80">{bank?.name} · {accountNumber}</p>
              </div>
              <p className="text-sm">Is this the right account for {info.payee || "the payee"}? {naira(info.amount)} will be sent now and can&apos;t be called back.</p>
              {moves && (
                <p className="text-xs text-muted-foreground">
                  The expense was approved as paid from {info.approvedBank.name}. The books will show it paid from {info.paystackBank.name} instead (moved back if the transfer fails).
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="flex gap-2 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <DialogFooter>
            {step === "account" ? (
              <>
                <Button variant="secondary" onClick={() => setOpen(false)} disabled={Boolean(busy)}>Cancel</Button>
                <Button onClick={check} disabled={!bank || accountNumber.length !== 10 || Boolean(busy)}>
                  {busy === "check" && <Loader2 className="h-4 w-4 animate-spin" />} Check account
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" onClick={() => { setStep("account"); setError(""); }} disabled={Boolean(busy)}>Back</Button>
                <Button onClick={pay} disabled={Boolean(busy)} className="bg-emerald-600 hover:bg-emerald-700">
                  {busy === "pay" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Pay {naira(info.amount)}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
