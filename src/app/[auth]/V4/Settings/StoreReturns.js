"use client";

// Settings → Store returns (backend controllers/storeReturns.js settings / saveSettings,
// lib/store/returns.js settingsOf): how long shoppers have to ask, how items come back, the
// collection fee, the drop-off address and the reasons (with "photo needed" and whose fault).
//   GET /api/StoreReturns   { settings, defaults: { reasons } }
//   PUT /api/StoreReturns   admins

import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const KIND = { fault: "Store's fault (delivery refunded, free collection)", "changed-mind": "Changed mind (collection fee applies)" };

export default function StoreReturns({ isAdmin }) {
  const [form, setForm] = useState(null);
  const [defaults, setDefaults] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let gone = false;
    (async () => {
      const r = await api.get("/api/StoreReturns");
      if (gone) return;
      if (!r.ok) return toast.error(r.data?.error || r.error || "Couldn't load the return settings");
      setForm(r.data.settings);
      setDefaults(r.data.defaults?.reasons || []);
    })();
    return () => {
      gone = true;
    };
  }, []);

  if (!form) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setReason = (i, k, v) => setForm((f) => ({ ...f, reasons: f.reasons.map((r, j) => (j === i ? { ...r, [k]: v } : r)) }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await api.put("/api/StoreReturns", {
      days: Number(form.days),
      dropOff: form.dropOff,
      collect: form.collect,
      collectionFee: Number(form.collectionFee) || 0,
      dropOffAddress: form.dropOffAddress,
      reasons: form.reasons.filter((x) => x.text.trim()),
    });
    setBusy(false);
    if (!r.ok) return toast.error(r.data?.error || r.error || "Couldn't save");
    setForm(r.data.settings);
    toast.success(r.data.message || "Saved");
  };

  const off = Number(form.days) === 0;
  return (
    <form onSubmit={save} className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Store returns</h2>
        <p className="text-sm text-muted-foreground">
          Shoppers ask to return items from their order page in your online store. You approve or decline in Return requests; when the items are back
          you mark them received, the stock goes back in and the refund goes back the way they paid. Switch off returns for a product on its page (&quot;Can be returned&quot;).
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="sr-days" className="text-sm font-medium">Days after delivery to ask for a return</label>
        <Input id="sr-days" type="number" min={0} max={90} value={form.days} onChange={(e) => set("days", e.target.value)} disabled={!isAdmin} className="w-32" />
        <p className="text-xs text-muted-foreground">{off ? "0: shoppers can't ask for returns online." : "Up to 90 days. 0 switches online returns off."}</p>
      </div>

      <fieldset className="space-y-3" disabled={!isAdmin || off}>
        <legend className="text-sm font-medium">How items come back</legend>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={form.dropOff} onChange={(e) => set("dropOff", e.target.checked)} className="mt-0.5 h-4 w-4 accent-primary" />
          <span>The shopper brings them back</span>
        </label>
        {form.dropOff && (
          <Input aria-label="Drop-off address" placeholder="Where to bring them (e.g. your shop's address)" value={form.dropOffAddress} maxLength={300} onChange={(e) => set("dropOffAddress", e.target.value)} />
        )}
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={form.collect} onChange={(e) => set("collect", e.target.checked)} className="mt-0.5 h-4 w-4 accent-primary" />
          <span>We collect them</span>
        </label>
        {form.collect && (
          <div className="flex flex-wrap items-center gap-2 pl-6 text-sm">
            <label htmlFor="sr-fee">Collection fee (₦)</label>
            <Input id="sr-fee" type="number" min={0} step="0.01" value={form.collectionFee} onChange={(e) => set("collectionFee", e.target.value)} className="w-32" />
            <span className="text-xs text-muted-foreground">Only when the shopper changed their mind; free when it&apos;s your fault.</span>
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-3" disabled={!isAdmin || off}>
        <legend className="text-sm font-medium">Reasons shoppers choose from</legend>
        <div className="space-y-2">
          {form.reasons.map((r, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-md border p-2">
              <Input aria-label={`Reason ${i + 1}`} value={r.text} maxLength={60} onChange={(e) => setReason(i, "text", e.target.value)} className="min-w-40 flex-1" />
              <select aria-label={`Whose fault: reason ${i + 1}`} value={r.kind} onChange={(e) => setReason(i, "kind", e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
                {Object.entries(KIND).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
              <label className="flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={r.photo} onChange={(e) => setReason(i, "photo", e.target.checked)} className="h-4 w-4 accent-primary" />
                Photo needed
              </label>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove reason ${i + 1}`} onClick={() => set("reasons", form.reasons.filter((_, j) => j !== i))}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {form.reasons.length < 20 && (
            <Button type="button" variant="outline" size="sm" onClick={() => set("reasons", [...form.reasons, { text: "", kind: "changed-mind", photo: false }])} className="gap-1">
              <Plus className="h-4 w-4" /> Add a reason
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={() => set("reasons", defaults)}>Use the standard reasons</Button>
        </div>
      </fieldset>

      {isAdmin && (
        <Button type="submit" disabled={busy} className="gap-2">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Save
        </Button>
      )}
    </form>
  );
}
