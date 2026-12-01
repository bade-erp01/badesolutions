"use client";

// Online payments: the business's OWN Paystack account, on its own (not part of the Subscription
// app). Customers pay subscription invoices and contract instalments from a link (and may save a
// card for automatic charges); the Payroll payouts add-on pays salaries from the same account.
// Backend: lib/subscriptions/payments.js, /api/online-payments/settings.

import { useEffect, useState } from "react";
import { CheckCircle2, Copy, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";

export default function OnlinePayments({ isAdmin }) {
  const [settings, setSettings] = useState(null);
  const [problem, setProblem] = useState("");
  const [banks, setBanks] = useState([]);
  const [form, setForm] = useState({ publicKey: "", secretKey: "", bankAccountId: "", enabled: false });
  // pay links on ordinary invoices: part payments and who bears Paystack's charge
  const [links, setLinks] = useState({ partial: false, minAmount: "5000", minPercent: "0", customerPaysFees: false, autoPost: false });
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
    setForm({ publicKey: r.data.publicKey || "", secretKey: "", bankAccountId: r.data.bankAccountId || "", enabled: r.data.enabled });
    const pl = r.data.payLinks || {};
    setStoreMode(r.data.storePayments?.mode || "transfer");
    setLinks({ partial: pl.partial === true, minAmount: String(pl.minAmount ?? 5000), minPercent: String(pl.minPercent ?? 0), customerPaysFees: pl.customerPaysFees === true, autoPost: pl.autoPost === true });
  };

  useEffect(() => {
    if (!isAdmin) return;
    load();
    api.get("/api/Bank/Accounts").then((r) => { if (r.ok && Array.isArray(r.data)) setBanks(r.data); });
  }, [isAdmin]);

  const save = async () => {
    setBusy("save");
    const body = {
      publicKey: form.publicKey,
      bankAccountId: form.bankAccountId || undefined,
      enabled: form.enabled,
      storePayments: { mode: storeMode },
      payLinks: { partial: links.partial, minAmount: Number(links.minAmount || 0), minPercent: Number(links.minPercent || 0), customerPaysFees: links.customerPaysFees, autoPost: links.autoPost },
    };
    if (form.secretKey.trim()) body.secretKey = form.secretKey.trim();
    const r = await api.put("/api/online-payments/settings", body);
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not saved");
    SuccessToast(r.data?.message || "Saved");
    setSettings(r.data.settings);
    setForm((f) => ({ ...f, secretKey: "", enabled: r.data.settings.enabled }));
  };

  const disconnect = async () => {
    if (!window.confirm("Disconnect Paystack? Pay links stop working and saved cards can no longer be charged.")) return;
    setBusy("remove");
    const r = await api.del("/api/online-payments/settings");
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not removed");
    SuccessToast("Paystack disconnected");
    load();
  };

  if (!isAdmin) return null;
  if (problem) return <p className="text-sm text-destructive">{problem}</p>;
  if (!settings) return <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Online payments (Paystack)</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Connect your own Paystack account so customers can pay subscription invoices and contract instalments from a link, straight into your account. With the Payroll payouts app, salaries are paid from the same account.
          Customers can choose to save their card; saved cards are charged automatically on each new invoice or due instalment. Payments are posted to the customer&apos;s account automatically.
        </p>
      </div>

      <div className="rounded-lg border p-4 flex items-start gap-3">
        {settings.connected ? <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5" /> : <ShieldCheck className="h-5 w-5 text-muted-foreground mt-0.5" />}
        <div className="text-sm">
          {settings.connected ? (
            <p>
              Connected in <b>{settings.mode === "live" ? "live" : "test"}</b> mode{settings.connectedAt ? ` since ${new Date(settings.connectedAt).toLocaleDateString()}` : ""}.{" "}
              {settings.enabled ? "Customers can pay online." : "Online payment is switched off."}
            </p>
          ) : (
            <p>Not connected. Enter your Paystack keys (Paystack dashboard → Settings → API Keys &amp; Webhooks).</p>
          )}
        </div>
      </div>

      <div className="grid gap-4">
        <div className="space-y-2">
          <Label htmlFor="pk">Public key</Label>
          <Input id="pk" placeholder="pk_live_…" value={form.publicKey} onChange={(e) => setForm({ ...form, publicKey: e.target.value })} autoComplete="off" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sk">Secret key {settings.connected && <span className="text-muted-foreground font-normal">(saved; enter a new one only to replace it)</span>}</Label>
          <Input id="sk" type="password" placeholder={settings.connected ? "••••••••" : "sk_live_…"} value={form.secretKey} onChange={(e) => setForm({ ...form, secretKey: e.target.value })} autoComplete="new-password" />
          <p className="text-xs text-muted-foreground">Checked with Paystack before it is saved, stored encrypted, and never shown again.</p>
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
        <div className="flex items-start gap-3">
          <Switch id="autoPost" checked={links.autoPost} onCheckedChange={(v) => setLinks({ ...links, autoPost: v })} className="mt-0.5" />
          <div>
            <Label htmlFor="autoPost">Post payments automatically</Label>
            <p className="text-xs text-muted-foreground mt-1">
              {links.autoPost
                ? "A payment Paystack confirms is posted to the ledger at once (Dr Bank, Cr Accounts Receivable), with no approval. A payment that needs checking (more than the balance, the invoice changed or cancelled) still waits for your accountant."
                : "Each payment waits for an accountant to verify it with Paystack and post it (Approve). Turn this on to post Paystack-confirmed payments at once."}
            </p>
          </div>
        </div>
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
            : "Paid online orders reach your staff only once Paystack confirms the payment; the payment is posted after the order is approved. An order paid online that you can't fulfil must be refunded, not deleted."}
          {storeMode !== "transfer" && !settings.enabled && " Paystack is switched off, so the store keeps taking transfer receipts until you switch it on."}
        </p>
      </div>

      <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
        <p className="text-sm font-medium">Webhook (recommended)</p>
        <p className="text-xs text-muted-foreground">In your Paystack dashboard, set this as the webhook URL, so payments are posted even when a customer closes the page before returning.</p>
        <div className="flex gap-2">
          <Input readOnly value={settings.webhookUrl} className="font-mono text-xs" />
          <Button type="button" variant="outline" size="icon" onClick={() => { navigator.clipboard?.writeText(settings.webhookUrl); SuccessToast("Copied"); }}><Copy className="h-4 w-4" /></Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button onClick={save} disabled={busy !== ""}>{busy === "save" ? "Checking with Paystack…" : "Save"}</Button>
        {settings.connected && (
          <Button variant="outline" onClick={disconnect} disabled={busy !== ""} className="gap-2"><Trash2 className="h-4 w-4" /> Disconnect</Button>
        )}
      </div>
    </div>
  );
}
