"use client";

// Online payments: customers pay invoices, instalments and online orders by card or transfer,
// normally through BADE (BadeCollect.js). A business's own Paystack account is connected, changed
// and disconnected by BADE staff only (V4/Bade-Collects/OwnPaystack.js); here its admins see it
// and keep the everyday settings. Backend: lib/subscriptions/payments.js, /api/online-payments/settings.

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import BadeCollect from "./BadeCollect";

export default function OnlinePayments({ isAdmin }) {
  const [settings, setSettings] = useState(null);
  const [problem, setProblem] = useState("");
  const [banks, setBanks] = useState([]);
  const [form, setForm] = useState({ bankAccountId: "", enabled: false });
  // pay links on ordinary invoices: part payments and who bears Paystack's charge
  const [links, setLinks] = useState({ partial: false, minAmount: "5000", minPercent: "0", customerPaysFees: false });
  // how the online store takes payment: "transfer" (as before), "online" (Paystack) or "both"
  const [storeMode, setStoreMode] = useState("transfer");
  const [busy, setBusy] = useState("");

  const load = async () => {
    const r = await api.get("/api/online-payments/settings");
    if (!r.ok) {
      setProblem(r.data?.error || r.error || "Could not load the payment settings");
      return;
    }
    setProblem("");
    setSettings(r.data);
    setForm({ bankAccountId: r.data.bankAccountId || "", enabled: r.data.enabled });
    const pl = r.data.payLinks || {};
    setStoreMode(r.data.storePayments?.mode || "transfer");
    setLinks({ partial: pl.partial === true, minAmount: String(pl.minAmount ?? 5000), minPercent: String(pl.minPercent ?? 0), customerPaysFees: pl.customerPaysFees === true });
  };

  useEffect(() => {
    if (!isAdmin) return;
    load();
    api.get("/api/Bank/Accounts").then((r) => { if (r.ok && Array.isArray(r.data)) setBanks(r.data); });
  }, [isAdmin]);

  const save = async () => {
    setBusy("save");
    const body = {
      // the business's own Paystack account, if BADE staff connected one
      ...(settings.connected ? { bankAccountId: form.bankAccountId || undefined, enabled: form.enabled } : {}),
      storePayments: { mode: storeMode },
      payLinks: { partial: links.partial, minAmount: Number(links.minAmount || 0), minPercent: Number(links.minPercent || 0), customerPaysFees: links.customerPaysFees },
    };
    const r = await api.put("/api/online-payments/settings", body);
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not saved");
    SuccessToast(r.data?.message || "Saved");
    setSettings(r.data.settings);
    setForm((f) => ({ ...f, enabled: r.data.settings.enabled }));
  };

  if (!isAdmin) return null;
  if (problem) return <p className="text-sm text-destructive">{problem}</p>;
  if (!settings) return <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>;

  const badeCollects = settings.badeCollect?.collector === "bade";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Online payments (Paystack)</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Customers pay subscription invoices, contract instalments and online orders from a link.
          They can choose to save their card; saved cards are charged automatically on each new invoice or due instalment. Payments are posted to the customer&apos;s account automatically.
        </p>
      </div>

      {/* through BADE's Paystack, as a subaccount (backend lib/payments/badeCollect.js) */}
      <BadeCollect view={settings.badeCollect} ledgerBanks={banks} onChange={load} />

      {settings.connected ? (
        <div className="grid gap-4 rounded-lg border p-4">
          <div className="flex items-start gap-3 text-sm">
            <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
            <div>
              <p className="font-medium">Your own Paystack account</p>
              <p>
                Connected in <b>{settings.mode === "live" ? "live" : "test"}</b> mode{settings.connectedAt ? ` since ${new Date(settings.connectedAt).toLocaleDateString()}` : ""}.{" "}
                {badeCollects ? "BADE collects your customers' payments, so this account is used for payouts." : settings.enabled ? "Customers can pay online." : "Online payment is switched off."}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">To change or disconnect this account, contact BADE support.</p>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Bank account your Paystack payouts go into</Label>
            <Select value={form.bankAccountId || undefined} onValueChange={(v) => setForm({ ...form, bankAccountId: v })}>
              <SelectTrigger><SelectValue placeholder="Choose the bank account" /></SelectTrigger>
              <SelectContent>
                {banks.map((b) => <SelectItem key={b._id} value={String(b._id)}>{b.NAME || b.name || String(b._id).slice(-6)}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Online payments are posted to this account (Dr Bank, Cr Accounts Receivable), like a payment posted by your accountant.</p>
          </div>
          <div className="flex items-center gap-3">
            <Switch id="on" checked={form.enabled} onCheckedChange={(v) => setForm({ ...form, enabled: v })} />
            <Label htmlFor="on">Customers can pay online</Label>
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Need your own Paystack account, for example to pay salaries from BADE? Contact BADE support and we&apos;ll connect it for you.</p>
      )}

      <div className="rounded-lg border p-4 space-y-4">
        <div>
          <p className="text-sm font-medium">Payment links on invoices</p>
          <p className="text-xs text-muted-foreground mt-1">For links sent from an invoice (Send payment link).</p>
        </div>
        <div className="flex items-start gap-3">
          <Switch id="partial" checked={links.partial} onCheckedChange={(v) => setLinks({ ...links, partial: v })} className="mt-0.5" />
          <div>
            <Label htmlFor="partial">Allow part payments</Label>
            <p className="text-xs text-muted-foreground mt-1">Whoever sends the link can ask for a fixed amount (for example a deposit) instead of the full balance. The rest stays due on the invoice; send another link for it.</p>
          </div>
        </div>
        {links.partial && (
          <div className="grid gap-3 sm:grid-cols-2 pl-12">
            <div className="space-y-1.5">
              <Label htmlFor="minAmount">Smallest part payment (₦)</Label>
              <Input id="minAmount" type="number" min="0" step="0.01" value={links.minAmount} onChange={(e) => setLinks({ ...links, minAmount: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="minPercent">or % of the invoice total</Label>
              <Input id="minPercent" type="number" min="0" max="100" step="0.01" value={links.minPercent} onChange={(e) => setLinks({ ...links, minPercent: e.target.value })} />
            </div>
            <p className="text-xs text-muted-foreground sm:col-span-2">The larger of the two applies. Paystack charges every payment (₦100 + 1.5% from ₦2,500), so very small part payments cost you more.</p>
          </div>
        )}
        <div className="flex items-start gap-3">
          <Switch id="fees" checked={links.customerPaysFees} onCheckedChange={(v) => setLinks({ ...links, customerPaysFees: v })} className="mt-0.5" />
          <div>
            <Label htmlFor="fees">Customer pays the Paystack charge</Label>
            <p className="text-xs text-muted-foreground mt-1">
              Paystack&apos;s charge (1.5%, + ₦100 from ₦2,500, at most ₦2,000) is added on top at checkout, so you receive the full amount. The invoice is credited with the amount only, not the charge.
              International cards cost more; you bear the difference on those.
            </p>
            <p className="text-xs text-amber-700 mt-1">If &quot;pass charges to customers&quot; is also on in your Paystack dashboard, customers would be charged twice: turn one of them off.</p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Payments Paystack confirms are posted to your books at once (Dr Bank, Cr Accounts Receivable). Only a payment that needs checking (more than the balance, or the invoice changed or was cancelled) waits for your accountant.
        </p>
      </div>

      <div className="rounded-lg border p-4 space-y-3">
        <div>
          <p className="text-sm font-medium">Online store payments</p>
          <p className="text-xs text-muted-foreground mt-1">How customers pay for orders in your online store. Every order still waits for your staff to approve it.</p>
        </div>
        <Select value={storeMode} onValueChange={setStoreMode}>
          <SelectTrigger className="sm:max-w-md"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="transfer">Bank transfer receipt (and cash on delivery for signed-in customers)</SelectItem>
            <SelectItem value="online">Pay online with Paystack only</SelectItem>
            <SelectItem value="both">Both: customers choose</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {storeMode === "transfer"
            ? "As now: customers upload their transfer receipt (or pay on delivery) and your staff check it."
            : "Paid online orders reach your staff once Paystack confirms the payment, which is posted to your books at once; staff still approve the order. An order paid online that you can't fulfil must be refunded, not deleted."}
          {storeMode !== "transfer" && !settings.enabled && !badeCollects && " Online payment is switched off, so the store keeps taking transfer receipts until you switch it on."}
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button onClick={save} disabled={busy !== ""}>{busy === "save" ? "Saving…" : "Save"}</Button>
      </div>
    </div>
  );
}
