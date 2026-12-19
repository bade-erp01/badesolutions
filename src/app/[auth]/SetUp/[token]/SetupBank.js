"use client";

// The optional bank step of the setup page: where customers' online payments go (backend
// lib/onboarding/signupBank.js). It saves on its own, apart from the profile form, and the
// account is set up with Paystack when the business is activated.
//   GET    /api/v1/setup/:token/banks
//   POST   /api/v1/setup/:token/bank   { bankCode, accountNumber }: checked with Paystack, then kept
//   DELETE /api/v1/setup/:token/bank

import { useState } from "react";
import { Landmark, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function SetupBank({ token, bank, onSaved }) {
  const [open, setOpen] = useState(false);
  const [banks, setBanks] = useState(null);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const path = `/api/v1/setup/${token}/bank`;

  const start = async () => {
    setOpen(true);
    setError("");
    if (banks) return;
    const r = await api.get(`${path}s`);
    if (r.ok) setBanks(r.data?.banks || []);
    else setError("The list of banks couldn't be loaded. You can skip this and add your bank account later.");
  };
  const save = async () => {
    if (busy) return;
    if (!bankCode) return setError("Choose your bank.");
    if (!/^\d{10}$/.test(accountNumber.replace(/\s+/g, ""))) return setError("Enter the 10-digit account number.");
    setBusy("save");
    setError("");
    const r = await api.post(path, { bankCode, accountNumber });
    setBusy("");
    if (!r.ok) return setError(r.data?.error || r.error || "That account couldn't be checked.");
    onSaved(r.data.bank);
    setOpen(false);
    setAccountNumber("");
  };
  const remove = async () => {
    setBusy("remove");
    setError("");
    const r = await api.del(path);
    setBusy("");
    if (!r.ok) return setError(r.data?.error || r.error || "That didn't work. Please try again.");
    onSaved(null);
  };

  return (
    <Card className="relative overflow-hidden border shadow-sm">
      <div className="absolute inset-x-0 top-0 h-1 bg-foreground" />
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Landmark className="h-5 w-5" /> Where should your money go? <span className="text-sm font-normal text-muted-foreground">(optional)</span>
        </CardTitle>
        <CardDescription>
          When customers pay you online, Paystack sends the money to this bank account, usually the next working day. You can skip this and add it later in Settings.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {bank && !open && (
          <div className="rounded-xl border bg-muted/40 px-4 py-3 text-sm">
            <p className="font-medium">{bank.accountName}</p>
            <p className="text-muted-foreground">{bank.bankName} {bank.accountNumber}</p>
            <p className={`mt-1 text-xs ${bank.nameMatch ? "text-emerald-700" : "text-amber-700"}`}>
              {bank.nameMatch ? "Matches your business name: you can take online payments once your account is active." : "This doesn't match your business name, so BADE will check it before online payments start."}
            </p>
          </div>
        )}
        {open && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="setup-bank">Bank</Label>
              <Select value={bankCode || undefined} onValueChange={setBankCode}>
                <SelectTrigger id="setup-bank" className="w-full"><SelectValue placeholder={banks ? "Choose your bank" : "Loading banks…"} /></SelectTrigger>
                <SelectContent className="max-h-72">{(banks || []).map((b) => <SelectItem key={b.code} value={b.code}>{b.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="setup-account">Account number</Label>
              <Input
                id="setup-account"
                inputMode="numeric"
                maxLength={13}
                placeholder="10 digits"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                // Enter saves the bank, not the whole profile form around it
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } }}
              />
            </div>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex flex-wrap gap-2">
          {open ? (
            <>
              <Button type="button" onClick={save} disabled={busy !== "" || !banks}>{busy === "save" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{busy === "save" ? "Checking…" : "Check and save account"}</Button>
              <Button type="button" variant="ghost" disabled={busy !== ""} onClick={() => { setOpen(false); setError(""); }}>Cancel</Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={start} disabled={busy !== ""}>{bank ? "Change account" : "Add bank account"}</Button>
              {bank && <Button type="button" variant="ghost" onClick={remove} disabled={busy !== ""}>Remove</Button>}
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
