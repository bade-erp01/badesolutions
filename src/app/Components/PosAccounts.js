"use client";

// The bank account each POS payment method posts to (backend: controllers/posController.js
// Settings, Business.posAccounts). Empty: the POS customer's account, as before. Paystack payments
// on the till post to the account set for Paystack under Online payments.

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { SuccessToast, ErrorMessage } from "../../../Functions/Mics";

const METHODS = [
  ["cash", "Cash (the till's cash drawer)"],
  ["transfer", "Transfer"],
  ["card", "Card"],
];

export default function PosAccounts({ current = {} }) {
  const [banks, setBanks] = useState([]);
  const [value, setValue] = useState({ cash: current.cash || "", transfer: current.transfer || "", card: current.card || "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/api/Bank/Accounts").then((r) => {
      if (r.ok && Array.isArray(r.data)) setBanks(r.data);
    });
  }, []);

  const save = async () => {
    setBusy(true);
    const r = await api.patch("/api/Pos/settings", { posAccounts: value }, { headers: { "Idempotency-Key": `pos-accounts-${Date.now()}` } });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not saved");
    SuccessToast("POS payment accounts saved");
  };

  return (
    <div className="space-y-3 sm:col-span-2 rounded-lg border p-4">
      <div>
        <p className="text-sm font-medium">P.O.S payment accounts</p>
        <p className="text-xs text-muted-foreground">Where each payment method&apos;s money goes in your books. Left empty: the P.O.S biller&apos;s bank account, as before.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {METHODS.map(([m, label]) => (
          <label key={m} className="space-y-1 text-sm">
            <span className="block text-muted-foreground">{label}</span>
            <select
              className="h-10 w-full rounded-md border bg-background px-2"
              value={value[m]}
              onChange={(e) => setValue((v) => ({ ...v, [m]: e.target.value }))}
            >
              <option value="">The P.O.S biller&apos;s account</option>
              {banks.map((b) => <option key={b._id} value={String(b._id)}>{b.NAME || String(b._id).slice(-6)}</option>)}
            </select>
          </label>
        ))}
      </div>
      <Button type="button" size="sm" onClick={save} disabled={busy}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save P.O.S accounts
      </Button>
    </div>
  );
}
