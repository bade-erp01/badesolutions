"use client";

// Create / edit an event and its ticket types (managers).
//   POST /api/events        PATCH /api/events/:id
// A ticket type's price can be ₦0 (free registration). Paid types can be set up now and given away
// as complimentary tickets; selling them online comes with payments (phase 2).

import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { newKey, selectCls, toLocalInput } from "./shared";

const blankTier = () => ({ key: newKey(), name: "", price: 0, quantity: "", perOrderMax: 5, description: "", onSale: true });
const fromEvent = (e) => ({
  title: e?.title || "", description: e?.description || "", venue: e?.venue || "", address: e?.address || "", onlineUrl: e?.onlineUrl || "",
  image: e?.image || "", startAt: toLocalInput(e?.startAt), endAt: toLocalInput(e?.endAt), salesEndAt: toLocalInput(e?.salesEndAt),
  capacity: e?.capacity ?? "",
  payAtVenue: { enabled: e?.payAtVenue?.enabled === true, holdMinutes: e?.payAtVenue?.holdMinutes ?? 60 },
  doorAccountId: e?.doorAccountId || "",
  refundPolicy: { when: e?.refundPolicy?.when || "always", hoursBefore: e?.refundPolicy?.hoursBefore ?? 48, partial: e?.refundPolicy?.partial !== false, feeBearer: e?.refundPolicy?.feeBearer || "business" },
});

export default function EventEditor({ event, onClose }) {
  const [f, setF] = useState(() => fromEvent(event));
  const [tiers, setTiers] = useState(() => (event?.tiers?.length ? event.tiers.map((t) => ({ ...t, key: t._id, quantity: t.quantity ?? "" })) : [{ ...blankTier(), name: "Regular" }]));
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e?.target ? e.target.value : e }));
  const setTier = (i, patch) => setTiers((l) => l.map((t, n) => (n === i ? { ...t, ...patch } : t)));
  const setPolicy = (patch) => setF((p) => ({ ...p, refundPolicy: { ...p.refundPolicy, ...patch } }));
  const anyPaid = tiers.some((t) => Number(t.price) > 0);
  const [accounts, setAccounts] = useState([]);
  useEffect(() => { api.get("/api/Bank/Accounts").then((r) => r.ok && Array.isArray(r.data) && setAccounts(r.data)); }, []);

  const save = async () => {
    if (!f.title.trim()) return ErrorMessage("Give the event a title");
    if (!f.startAt) return ErrorMessage("When does it start?");
    if (tiers.some((t) => !t.name.trim())) return ErrorMessage("Every ticket type needs a name");
    setBusy(true);
    const iso = (v) => (v ? new Date(v).toISOString() : null);
    const body = {
      ...f, startAt: iso(f.startAt), endAt: iso(f.endAt), salesEndAt: iso(f.salesEndAt), capacity: f.capacity === "" ? null : Number(f.capacity),
      refundPolicy: { ...f.refundPolicy, hoursBefore: Number(f.refundPolicy.hoursBefore) || 0 },
      payAtVenue: { enabled: f.payAtVenue.enabled, holdMinutes: Number(f.payAtVenue.holdMinutes) || 0 },
      tiers: tiers.map(({ key, issued, left, ...t }) => ({ ...t, price: Number(t.price) || 0, quantity: t.quantity === "" ? null : Number(t.quantity), perOrderMax: Number(t.perOrderMax) || 5 })),
    };
    const r = event
      ? await api.patch(`/api/events/${event._id}`, body)
      : await api.post("/api/events", body, { headers: { "Idempotency-Key": newKey() } });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "The event couldn't be saved");
    SuccessToast(event ? "Event saved" : "Event created as a draft: publish it when it's ready");
    onClose(r.data);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose(null)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{event ? "Edit event" : "New event"}</DialogTitle>
          <DialogDescription>{event ? "Changes show on your events page straight away if the event is published." : "Saved as a draft. Nobody sees it until you publish it."}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Title *" className="sm:col-span-2"><Input value={f.title} onChange={set("title")} maxLength={120} placeholder="e.g. Product launch night" /></F>
          <F label="Starts *"><Input type="datetime-local" value={f.startAt} onChange={set("startAt")} /></F>
          <F label="Ends (2 hours later if empty)"><Input type="datetime-local" value={f.endAt} onChange={set("endAt")} /></F>
          <F label="Venue"><Input value={f.venue} onChange={set("venue")} maxLength={200} placeholder="e.g. Eko Hotel, Hall A" /></F>
          <F label="Address"><Input value={f.address} onChange={set("address")} maxLength={300} /></F>
          <F label="Online link (if it's online)"><Input value={f.onlineUrl} onChange={set("onlineUrl")} maxLength={300} placeholder="https://" /></F>
          <F label="Capacity (empty: no limit)"><Input type="number" min={1} value={f.capacity} onChange={set("capacity")} /></F>
          <F label="Registration closes (empty: when the event ends)"><Input type="datetime-local" value={f.salesEndAt} onChange={set("salesEndAt")} /></F>
          <F label="Cover image link"><Input value={f.image} onChange={set("image")} maxLength={500} placeholder="https://…/banner.jpg" /></F>
          <F label="About the event" className="sm:col-span-2"><Textarea rows={5} value={f.description} onChange={set("description")} maxLength={5000} placeholder="What's happening, who it's for, the programme" /></F>
        </div>

        <div className="space-y-3 border-t pt-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Ticket types</p>
              <p className="text-xs text-muted-foreground">₦0 = free registration. Paid types can be given away as complimentary tickets; selling them online comes with online payments.</p>
            </div>
            <Button type="button" size="sm" variant="outline" disabled={tiers.length >= 10} onClick={() => setTiers((l) => [...l, blankTier()])}><Plus className="h-4 w-4" />Add</Button>
          </div>
          {tiers.map((t, i) => (
            <div key={t.key} className="grid gap-3 rounded-md border p-3 sm:grid-cols-12">
              <div className="sm:col-span-4"><Label className="text-xs">Name</Label><Input value={t.name} onChange={(e) => setTier(i, { name: e.target.value })} maxLength={60} placeholder="e.g. VIP" /></div>
              <div className="sm:col-span-2"><Label className="text-xs">Price (₦)</Label><Input type="number" min={0} value={t.price} onChange={(e) => setTier(i, { price: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label className="text-xs">How many</Label><Input type="number" min={t.issued || 1} value={t.quantity} placeholder="No limit" onChange={(e) => setTier(i, { quantity: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label className="text-xs">Most per person</Label><Input type="number" min={1} max={20} value={t.perOrderMax} onChange={(e) => setTier(i, { perOrderMax: e.target.value })} /></div>
              <div className="flex items-end justify-between gap-2 sm:col-span-2">
                <label className="flex items-center gap-2 text-xs"><Switch checked={t.onSale !== false} onCheckedChange={(v) => setTier(i, { onSale: v })} />On sale</label>
                <Button type="button" size="icon" variant="ghost" disabled={tiers.length === 1 || Number(t.issued) > 0} onClick={() => setTiers((l) => l.filter((_, n) => n !== i))} aria-label="Remove ticket type" title={Number(t.issued) > 0 ? "Has tickets: take it off sale instead" : "Remove"}><Trash2 className="h-4 w-4" /></Button>
              </div>
              <div className="sm:col-span-12"><Input value={t.description} onChange={(e) => setTier(i, { description: e.target.value })} maxLength={200} placeholder="What's included (optional)" /></div>
              {Number(t.issued) > 0 && <p className="text-xs text-muted-foreground sm:col-span-12">{t.issued} issued</p>}
            </div>
          ))}
        </div>

        {anyPaid && (
          <div className="space-y-3 border-t pt-4">
            <div>
              <p className="font-medium">Payments at the venue</p>
              <p className="text-xs text-muted-foreground">The account door payments (reservations paid at the venue, and tickets sold at the door) are posted to.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <F label="Door payments go to">
                <select className={selectCls} value={f.doorAccountId} onChange={(e) => setF((p) => ({ ...p, doorAccountId: e.target.value }))}>
                  <option value="">— choose an account —</option>
                  {accounts.map((a) => <option key={a._id} value={a._id}>{a.NAME || a.bankName}{a.AccountNum ? ` · ${a.AccountNum}` : ""}</option>)}
                </select>
              </F>
              <label className="flex items-center gap-3 self-end text-sm"><Switch checked={f.payAtVenue.enabled} onCheckedChange={(v) => setF((p) => ({ ...p, payAtVenue: { ...p.payAtVenue, enabled: v } }))} />Buyers can reserve online and pay at the venue</label>
              {f.payAtVenue.enabled && <F label="Hold unpaid reservations until (minutes after the start)"><Input type="number" min={0} max={1440} value={f.payAtVenue.holdMinutes} onChange={(e) => setF((p) => ({ ...p, payAtVenue: { ...p.payAtVenue, holdMinutes: e.target.value } }))} /></F>}
              {f.payAtVenue.enabled && !f.doorAccountId && <p className="text-xs text-destructive sm:col-span-2">Choose the account for door payments, or reservations won&apos;t be offered.</p>}
            </div>
          </div>
        )}

        {anyPaid && (
          <div className="space-y-3 border-t pt-4">
            <div>
              <p className="font-medium">Refunds of paid tickets</p>
              <p className="text-xs text-muted-foreground">Shown to buyers. A cancelled event is always refunded in full. Accountants, the CFO or an administrator click Refund; an administrator can go outside the policy with a reason.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <F label="Refunds allowed">
                <select className={selectCls} value={f.refundPolicy.when} onChange={(e) => setPolicy({ when: e.target.value })}>
                  <option value="always">Any time</option>
                  <option value="before">Until some hours before the event</option>
                  <option value="cancelled">Only if the event is cancelled</option>
                  <option value="never">Never (unless cancelled)</option>
                </select>
              </F>
              {f.refundPolicy.when === "before" && <F label="Hours before the start"><Input type="number" min={0} max={720} value={f.refundPolicy.hoursBefore} onChange={(e) => setPolicy({ hoursBefore: e.target.value })} /></F>}
              <F label="Paystack's charge on a refund">
                <select className={selectCls} value={f.refundPolicy.feeBearer} onChange={(e) => setPolicy({ feeBearer: e.target.value })}>
                  <option value="business">The business pays it (buyer gets everything back)</option>
                  <option value="buyer">Kept from the refund (buyer pays it)</option>
                </select>
              </F>
              <label className="flex items-center gap-3 self-end text-sm"><Switch checked={f.refundPolicy.partial} onCheckedChange={(v) => setPolicy({ partial: v })} />Single tickets of an order can be refunded</label>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onClose(null)} disabled={busy}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{event ? "Save" : "Create draft"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function F({ label, className = "", children }) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}
