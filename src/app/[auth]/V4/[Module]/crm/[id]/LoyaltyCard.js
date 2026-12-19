"use client";

// A customer's online-store loyalty points (backend controllers/storeLoyalty.js customer / adjust;
// docs/store-loyalty.md): ready, on the way, value, who referred them, friends they brought, recent
// history; admins and the CFO can add or remove points with a reason (the customer sees it).
//   GET  /api/store-loyalty/customers/:id
//   POST /api/store-loyalty/customers/:id/adjust { points, reason }
// Nothing shows when the store doesn't run loyalty and the customer has no points, or the user
// can't see points.

import { useEffect, useState } from "react";
import { Gift, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const num = (n) => (Number(n) || 0).toLocaleString("en-NG");
const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (d) => (d ? new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }) : "");
const KIND = { pending: "On the way", earned: "Earned", spent: "Used on an order", back: "Given back", expired: "Expired", adjusted: "Adjusted", referral: "Referral reward", void: "Not earned" };
const REF_STATUS = { waiting: "waiting for their first order", "friend-done": "first order rewarded", rewarded: "rewarded" };

export default function LoyaltyCard({ customerId, className = "" }) {
  const [data, setData] = useState(null);
  const [canAdjust, setCanAdjust] = useState(false);
  const [open, setOpen] = useState(false);
  const [points, setPoints] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let gone = false;
    (async () => {
      const r = await api.get(`/api/store-loyalty/customers/${customerId}`);
      if (gone || !r.ok) return; // no access, or an older backend: no card
      setData(r.data.loyalty);
      setCanAdjust(Boolean(r.data.canAdjust));
    })();
    return () => {
      gone = true;
    };
  }, [customerId]);

  if (!data || (!data.on && !data.ready && !data.pending && !data.referredBy)) return null;

  // not a <form>: the customer page is one big form, and a form inside it would submit the page
  const adjust = async () => {
    if (busy || !Number(points) || reason.trim().length < 3) return;
    setBusy(true);
    const r = await api.post(`/api/store-loyalty/customers/${customerId}/adjust`, { points: Number(points), reason });
    setBusy(false);
    if (!r.ok) return toast.error(r.data?.error || r.error || "Couldn't change the points");
    setData((d) => ({ ...d, ...r.data.loyalty }));
    setOpen(false);
    setPoints("");
    setReason("");
    toast.success(r.data.message || "Points updated");
  };

  return (
    <div className={`rounded-xl border bg-card text-card-foreground shadow-sm ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 p-6 pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold"><Gift className="h-4 w-4 text-primary" /> Loyalty points</h3>
          <p className="text-xs text-muted-foreground">Earned and used in your online store{data.on ? "" : " (loyalty is switched off now; points already earned are kept)"}.</p>
        </div>
        {canAdjust && !open && (
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>Adjust points</Button>
        )}
      </div>
      <div className="space-y-4 p-6 pt-0">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">Ready</p>
            <p className="text-xl font-semibold">{num(data.ready)}</p>
            <p className="text-xs text-muted-foreground">{naira(data.value)}</p>
          </div>
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">On the way</p>
            <p className="text-xl font-semibold">{num(data.pending)}</p>
            <p className="text-xs text-muted-foreground">after the return period</p>
          </div>
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">Friends brought</p>
            <p className="text-xl font-semibold">{num(data.referralsRewarded)}</p>
            <p className="text-xs text-muted-foreground">{data.code ? `code ${data.code}` : "no referral code yet"}</p>
          </div>
        </div>
        {data.referredBy && (
          <p className="text-sm text-muted-foreground">
            Referred by <span className="font-medium text-foreground">{data.referredBy.name || "a customer"}</span> on {day(data.referredBy.at)}: {REF_STATUS[data.referredBy.status] || data.referredBy.status}.
          </p>
        )}
        {(data.expiring || []).length > 0 && (
          <p className="text-sm text-amber-700 dark:text-amber-400">
            {data.expiring.map((x) => `${num(x.points)} expire on ${day(x.on)}`).join("; ")}.
          </p>
        )}
        {data.unbooked > 0 && (
          <p className="text-xs text-amber-700 dark:text-amber-400">{data.unbooked} journal(s) for these points are waiting to be written; tonight&apos;s run tries again.</p>
        )}

        {open && (
          <div role="group" aria-label="Add or remove points" className="space-y-3 rounded-lg border p-3">
            <p className="text-sm font-medium">Add or remove points</p>
            <div className="flex flex-wrap gap-2">
              <Input aria-label="Points (negative to remove)" type="number" step={1} placeholder="e.g. 200 or -200" value={points} onChange={(e) => setPoints(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} className="w-40" />
              <Input aria-label="Reason" placeholder="Reason (the customer sees it)" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); adjust(); } }} className="min-w-48 flex-1" />
            </div>
            <p className="text-xs text-muted-foreground">Booked to Loyalty Points Owed at today&apos;s point value. You can only remove points that are ready.</p>
            <div className="flex gap-2">
              <Button type="button" size="sm" onClick={adjust} disabled={busy || !Number(points) || reason.trim().length < 3} className="gap-1.5">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            </div>
          </div>
        )}

        {(data.history || []).length > 0 && (
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Recent</p>
            <ul className="divide-y text-sm">
              {data.history.slice(0, 8).map((h, i) => (
                <li key={`${h.at}-${i}`} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="min-w-0 truncate">
                    {KIND[h.kind] || h.kind}
                    <span className="text-xs text-muted-foreground"> · {day(h.at)}{h.ref ? ` · ${h.ref}` : ""}{h.note ? ` · ${h.note}` : ""}</span>
                  </span>
                  <span className={`shrink-0 font-medium ${h.points < 0 ? "text-muted-foreground" : "text-emerald-600"}`}>{h.points > 0 ? "+" : ""}{num(h.points)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
