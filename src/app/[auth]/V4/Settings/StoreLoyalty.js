"use client";

// Settings → Loyalty (backend controllers/storeLoyalty.js settings / saveSettings, lib/store/loyalty.js
// cleanSettings; docs/store-loyalty.md): points shoppers earn in the online store, what they're worth,
// how much of an order they can pay, expiry, and referrals (one of three rewards).
//   GET /api/StoreLoyalty   { settings (+ example, startedOn), defaults, promotions: [{ id, name, code }] }
//   PUT /api/StoreLoyalty   admins

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
const KINDS = [
  { id: "both", label: "Points for both", help: "The friend and the shopper who shared the link both get points." },
  { id: "referrer", label: "Points for the referrer only", help: "Only the shopper who shared the link gets points." },
  { id: "coupon", label: "A discount for the friend, points for the referrer", help: "The friend's first order gets one of your promotions (only referred friends can use its code); the referrer gets points." },
];

export default function StoreLoyalty({ isAdmin }) {
  const [form, setForm] = useState(null);
  const [promotions, setPromotions] = useState([]);
  const [startedOn, setStartedOn] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let gone = false;
    (async () => {
      const r = await api.get("/api/StoreLoyalty");
      if (gone) return;
      if (!r.ok) return toast.error(r.data?.error || r.error || "Couldn't load the loyalty settings");
      setForm(r.data.settings);
      setStartedOn(r.data.settings.startedOn || null);
      setPromotions(r.data.promotions || []);
    })();
    return () => {
      gone = true;
    };
  }, []);

  if (!form) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setRef = (k, v) => setForm((f) => ({ ...f, referral: { ...f.referral, [k]: v } }));
  const r = form.referral || {};

  // the example, worked out here as the shopper will see it
  const pts = Math.floor(10000 / (Number(form.nairaPer) || 1)) * (Number(form.pointsPer) || 0);
  const example = `Spend ₦10,000 → earn ${pts.toLocaleString("en-NG")} points worth ${naira(pts * (Number(form.pointValue) || 0))}`;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const out = await api.put("/api/StoreLoyalty", {
      on: form.on,
      pointsPer: Number(form.pointsPer),
      nairaPer: Number(form.nairaPer),
      pointValue: Number(form.pointValue),
      capPercent: Number(form.capPercent),
      minSpend: Number(form.minSpend),
      expiryMonths: Number(form.expiryMonths),
      referral: {
        on: r.on,
        kind: r.kind,
        referrerPoints: Number(r.referrerPoints) || 0,
        friendPoints: Number(r.friendPoints) || 0,
        couponRuleId: r.couponRuleId || "",
        monthlyCap: Number(r.monthlyCap) || 1,
      },
    });
    setBusy(false);
    if (!out.ok) return toast.error(out.data?.error || out.error || "Couldn't save");
    setForm(out.data.settings);
    setStartedOn(out.data.settings.startedOn || null);
    toast.success(out.data.message || "Saved");
  };

  const withCode = promotions.filter((p) => p.code);
  return (
    <form onSubmit={save} className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Loyalty points</h2>
        <p className="text-sm text-muted-foreground">
          Shoppers earn points on online orders that are delivered and paid, once your return period has passed, and use them to pay part of
          later orders. Points owed are kept in the books as <em>Loyalty Points Owed</em>; you can see them under Reports → Loyalty points.
        </p>
      </div>

      <label className="flex items-start gap-3 rounded-lg border p-4">
        <input type="checkbox" checked={form.on} onChange={(e) => set("on", e.target.checked)} disabled={!isAdmin} className="mt-1 h-4 w-4 accent-primary" />
        <span>
          <span className="block text-sm font-medium">Give loyalty points in my online store</span>
          <span className="block text-xs text-muted-foreground">
            {startedOn ? `Running since ${new Date(startedOn).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}. ` : "Orders placed after you switch it on earn points. "}
            Switching it off stops earning and spending; points already earned stay with your shoppers.
          </span>
        </span>
      </label>

      <fieldset className="space-y-4" disabled={!isAdmin}>
        <legend className="text-sm font-medium">Earning</legend>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Input aria-label="Points earned" type="number" min={1} step={1} value={form.pointsPer} onChange={(e) => set("pointsPer", e.target.value)} className="w-24" />
          <span>point(s) for every ₦</span>
          <Input aria-label="For every naira" type="number" min={1} step="0.01" value={form.nairaPer} onChange={(e) => set("nairaPer", e.target.value)} className="w-28" />
          <span>paid for items (not delivery)</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>One point is worth ₦</span>
          <Input aria-label="One point is worth" type="number" min={0.01} step="0.01" value={form.pointValue} onChange={(e) => set("pointValue", e.target.value)} className="w-28" />
        </div>
        <p className="rounded-md bg-muted px-3 py-2 text-sm">{example}</p>
      </fieldset>

      <fieldset className="space-y-4" disabled={!isAdmin}>
        <legend className="text-sm font-medium">Spending</legend>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Points can pay up to</span>
          <Input aria-label="Most of an order points can pay (%)" type="number" min={1} max={100} step={1} value={form.capPercent} onChange={(e) => set("capPercent", e.target.value)} className="w-20" />
          <span>% of an order&apos;s items</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Shoppers need at least</span>
          <Input aria-label="Fewest points a shopper can spend" type="number" min={0} step={1} value={form.minSpend} onChange={(e) => set("minSpend", e.target.value)} className="w-28" />
          <span>points to use them</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Points expire after</span>
          <Input aria-label="Points expire after (months, 0 = never)" type="number" min={0} max={120} step={1} value={form.expiryMonths} onChange={(e) => set("expiryMonths", e.target.value)} className="w-20" />
          <span>months (0 = never). Shoppers are emailed 14 days before.</span>
        </div>
      </fieldset>

      <fieldset className="space-y-4 rounded-lg border p-4" disabled={!isAdmin || !form.on}>
        <legend className="px-1 text-sm font-medium">Referrals</legend>
        <label className="flex items-start gap-3">
          <input type="checkbox" checked={Boolean(r.on)} onChange={(e) => setRef("on", e.target.checked)} className="mt-1 h-4 w-4 accent-primary" />
          <span className="text-sm">
            Shoppers can share a link to my store
            <span className="block text-xs text-muted-foreground">
              Rewarded when a new shopper who came through the link has their first order delivered, paid and past the return period. Shoppers can&apos;t refer themselves.
            </span>
          </span>
        </label>
        {r.on && (
          <div className="space-y-4 pl-7">
            <div className="space-y-2">
              {KINDS.map((k) => (
                <label key={k.id} className="flex items-start gap-2 text-sm">
                  <input type="radio" name="ref-kind" value={k.id} checked={r.kind === k.id} onChange={() => setRef("kind", k.id)} className="mt-1 accent-primary" />
                  <span>
                    {k.label}
                    <span className="block text-xs text-muted-foreground">{k.help}</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>The referrer gets</span>
              <Input aria-label="Referrer's points" type="number" min={0} step={1} value={r.referrerPoints} onChange={(e) => setRef("referrerPoints", e.target.value)} className="w-28" />
              <span>points ({naira((Number(r.referrerPoints) || 0) * (Number(form.pointValue) || 0))})</span>
            </div>
            {r.kind === "both" && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span>The friend gets</span>
                <Input aria-label="Friend's points" type="number" min={0} step={1} value={r.friendPoints} onChange={(e) => setRef("friendPoints", e.target.value)} className="w-28" />
                <span>points ({naira((Number(r.friendPoints) || 0) * (Number(form.pointValue) || 0))})</span>
              </div>
            )}
            {r.kind === "coupon" && (
              <div className="space-y-1 text-sm">
                <label htmlFor="ref-rule">The friend&apos;s first order gets</label>
                <select id="ref-rule" value={r.couponRuleId || ""} onChange={(e) => setRef("couponRuleId", e.target.value)} className="h-9 w-full max-w-sm rounded-md border border-input bg-background px-2 text-sm">
                  <option value="">Choose a promotion…</option>
                  {withCode.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.code})</option>)}
                </select>
                <p className="text-xs text-muted-foreground">
                  {withCode.length ? "Only promotions with a coupon code are listed. Once chosen, only referred friends can use that code." : "Add a promotion with a coupon code first (Settings → Online store)."}
                </p>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>At most</span>
              <Input aria-label="Rewards per referrer each month" type="number" min={1} max={1000} step={1} value={r.monthlyCap} onChange={(e) => setRef("monthlyCap", e.target.value)} className="w-20" />
              <span>rewards per shopper each month</span>
            </div>
          </div>
        )}
      </fieldset>

      {isAdmin ? (
        <Button type="submit" disabled={busy} className="gap-2">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">Only an administrator can change these settings.</p>
      )}
    </form>
  );
}
