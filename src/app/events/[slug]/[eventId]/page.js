"use client";

// One event and its registration form (backend: controllers/events.js publicEvent, publicRegister).
//   GET  /api/events/b/:slug/:eventId
//   POST /api/events/b/:slug/:eventId/register { tierId, quantity, holder, guests, consent, turnstileToken }
// Free tickets only for now; paid ticket types show their price with "contact the organiser".

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CalendarDays, CheckCircle2, Loader2, MapPin, Video } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Turnstile, { TURNSTILE_SITE_KEY } from "@/components/Turnstile";
import Shell, { lagosWhen, naira } from "../../Shell";

export default function EventPublicDetail() {
  const { slug, eventId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tierId, setTierId] = useState("");
  const [qty, setQty] = useState(1);
  const [holder, setHolder] = useState({ name: "", email: "", phone: "" });
  const [guests, setGuests] = useState([]);
  const [consent, setConsent] = useState(false);
  const [human, setHuman] = useState("");
  const [humanReset, setHumanReset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState(null);
  // a paid ticket: pay online now, or reserve and pay at the venue (when the event allows it)
  const [payMode, setPayMode] = useState("online");

  useEffect(() => {
    api.get(`/api/events/b/${encodeURIComponent(slug)}/${encodeURIComponent(eventId)}`).then((r) => {
      if (!r.ok) return setError(r.data?.error || r.error || "This event couldn't be loaded.");
      setData(r.data);
      const first = r.data.event.tiers.find((t) => t.available);
      if (first) setTierId(first._id);
    });
  }, [slug, eventId]);

  const tier = data?.event.tiers.find((t) => t._id === tierId);
  useEffect(() => { setGuests((g) => Array.from({ length: Math.max(0, qty - 1) }, (_, i) => g[i] || "")); }, [qty]);

  const register = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!tier) return setFormError("Choose a ticket.");
    if (!holder.name.trim() || !holder.email.trim()) return setFormError("Your name and email address, please.");
    if (tier.paid && !holder.phone.trim()) return setFormError("Your phone number, please.");
    if (!consent) return setFormError("Please agree to the organiser keeping your details for this event.");
    setBusy(true);
    const body = { tierId, quantity: qty, holder, guests: guests.map((name) => ({ name })), consent: true, turnstileToken: human };
    const base = `/api/events/b/${encodeURIComponent(slug)}/${encodeURIComponent(eventId)}`;
    // reserve now, pay at the venue: the places are taken with no money (backend lib/events/sales.js reserve)
    if (tier.paid && (payMode === "venue" || !tier.buyable) && tier.reservable) {
      const r = await api.post(`${base}/reserve`, body);
      setBusy(false);
      if (!r.ok) { setFormError(r.data?.error || r.error || "The reservation couldn't be made. Please try again."); setHumanReset((n) => n + 1); return; }
      setDone({ list: r.data.tickets, payDue: r.data.amount, payBy: r.data.payBy });
      return;
    }
    // a paid ticket: the places are held while the buyer pays on Paystack (backend lib/events/sales.js)
    if (tier.paid) {
      const r = await api.post(`${base}/checkout`, body);
      if (!r.ok || !r.data?.url) { setBusy(false); setFormError(r.data?.error || r.error || "The payment couldn't be started. Please try again."); setHumanReset((n) => n + 1); return; }
      window.location.assign(r.data.url);
      return;
    }
    const r = await api.post(`${base}/register`, body);
    setBusy(false);
    if (!r.ok) { setFormError(r.data?.error || r.error || "Registration failed. Please try again."); setHumanReset((n) => n + 1); return; }
    setDone({ list: r.data.tickets });
  };

  if (error) return <Shell><p className="py-20 text-center text-muted-foreground">{error}</p></Shell>;
  if (!data) return <Shell><div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div></Shell>;
  const { business, event } = data;
  const where = [event.venue, event.address].filter(Boolean).join(", ");
  const anyFree = event.tiers.some((t) => t.available);

  return (
    <Shell>
      <div className="pt-6"><Link href={`/events/${slug}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />All events by {business.name}</Link></div>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(380px,440px)] lg:items-start lg:gap-10">
      <div className="min-w-0">
      {event.image && <img src={event.image} alt="" className="mt-4 aspect-[2/1] w-full rounded-xl object-cover" />}
      <header className="space-y-2 py-5 sm:py-6">
        <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">{event.title}</h1>
        <p className="flex items-start gap-2 text-muted-foreground"><CalendarDays className="mt-1 h-4 w-4 shrink-0" />{lagosWhen(event.startAt)}</p>
        {where && <p className="flex items-start gap-2 text-muted-foreground"><MapPin className="mt-1 h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{where}</span></p>}
        {event.online && <p className="flex items-center gap-2 text-muted-foreground"><Video className="h-4 w-4" />Online (the link is in your ticket email)</p>}
      </header>
      {event.description && <p className="mb-6 whitespace-pre-line break-words">{event.description}</p>}
      </div>

      <div className="lg:sticky lg:top-6 lg:mt-4">
      {done ? (
        <Card className="border-green-600">
          <CardContent className="space-y-3 p-6">
            <p className="flex items-center gap-2 text-lg font-semibold"><CheckCircle2 className="h-6 w-6 text-green-600" />{done.payDue > 0 ? "You're booked" : "You're registered"}</p>
            {done.payDue > 0 && <p className="rounded-md border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">Reserved, not paid yet: pay <b>{naira(done.payDue)}</b> at the venue. Unpaid reservations are released{done.payBy ? ` at ${lagosWhen(done.payBy)}` : " after the start"}.</p>}
            <p className="text-sm text-muted-foreground">Your ticket{done.list.length === 1 ? " is" : "s are"} on the way to {holder.email}. You can also open {done.list.length === 1 ? "it" : "them"} now:</p>
            <ul className="space-y-2">{done.list.map((t) => <li key={t.code}><a href={t.url} className="block rounded-md border px-3 py-2.5 text-primary underline-offset-2 hover:underline">{t.name} · <span className="font-mono">{t.code}</span></a></li>)}</ul>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader><CardTitle>Tickets</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              {event.tiers.map((t) => (
                <label key={t._id} className={`flex min-h-12 items-start gap-3 rounded-md border p-3 ${t.available ? "cursor-pointer" : "opacity-60"} ${tierId === t._id ? "border-primary ring-1 ring-primary" : ""}`}>
                  <input type="radio" name="tier" className="mt-1 h-5 w-5 shrink-0" disabled={!t.available} checked={tierId === t._id} onChange={() => { setTierId(t._id); setQty(1); }} />
                  <span className="flex-1">
                    <span className="flex justify-between gap-2 font-medium"><span className="min-w-0 break-words">{t.name}</span><span className="shrink-0">{naira(t.price)}</span></span>
                    {t.description && <span className="block text-sm text-muted-foreground">{t.description}</span>}
                    {t.soldOut ? <span className="block text-sm text-muted-foreground">Sold out</span> : t.paid && !t.buyable && !t.reservable ? <span className="block text-sm text-muted-foreground">Contact the organiser to buy this ticket.</span> : t.paid && !t.buyable ? <span className="block text-sm text-muted-foreground">Reserve now, pay at the venue.</span> : null}
                  </span>
                </label>
              ))}
            </div>

            {!event.salesOpen ? <p className="text-sm text-muted-foreground">Registration for this event is closed.</p>
              : !anyFree ? <p className="text-sm text-muted-foreground">No tickets can be taken online right now.</p>
              : (
                <form onSubmit={register} className="space-y-4">
                  {tier && tier.perOrderMax > 1 && (
                    <div className="space-y-1.5">
                      <Label>How many people?</Label>
                      <select className="h-11 w-full rounded-md border bg-background px-3 text-base sm:w-auto sm:text-sm" value={qty} onChange={(e) => setQty(Number(e.target.value))}>
                        {Array.from({ length: tier.perOrderMax }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2"><Label>Your name *</Label><Input autoComplete="name" value={holder.name} onChange={(e) => setHolder((h) => ({ ...h, name: e.target.value }))} maxLength={120} required /></div>
                    <div className="space-y-1.5"><Label>Email *</Label><Input type="email" inputMode="email" autoComplete="email" value={holder.email} onChange={(e) => setHolder((h) => ({ ...h, email: e.target.value }))} maxLength={160} required /></div>
                    <div className="space-y-1.5"><Label>Phone{tier?.paid ? " *" : ""}</Label><Input type="tel" inputMode="tel" autoComplete="tel" value={holder.phone} onChange={(e) => setHolder((h) => ({ ...h, phone: e.target.value }))} maxLength={30} /></div>
                  </div>
                  {guests.map((g, i) => (
                    <div key={i} className="space-y-1.5"><Label>Guest {i + 1} name</Label><Input value={g} onChange={(e) => setGuests((l) => l.map((x, n) => (n === i ? e.target.value : x)))} maxLength={120} placeholder="Optional" /></div>
                  ))}
                  <label className="flex cursor-pointer items-start gap-3 text-sm">
                    <Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5" />
                    <span>{business.name} may keep my details to manage this event and send me my tickets.</span>
                  </label>
                  {tier?.paid && tier.buyable && tier.reservable && (
                    <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="How to pay">
                      {[["online", "Pay online now", "Card, transfer or USSD with Paystack"], ["venue", "Reserve, pay at the venue", "Cash, transfer or card at the door"]].map(([k, label, hint]) => (
                        <label key={k} className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-md border p-3 text-sm ${payMode === k ? "border-primary ring-1 ring-primary" : ""}`}>
                          <input type="radio" name="paymode" className="mt-0.5 h-5 w-5 shrink-0" checked={payMode === k} onChange={() => setPayMode(k)} />
                          <span><span className="block font-medium">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
                        </label>
                      ))}
                    </div>
                  )}
                  {TURNSTILE_SITE_KEY && <Turnstile onToken={setHuman} resetKey={humanReset} />}
                  {formError && <p className="text-sm text-destructive">{formError}</p>}
                  <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{tier?.paid ? ((payMode === "venue" || !tier.buyable) && tier.reservable ? `Reserve · pay ${naira(tier.price * qty)} at the venue` : `Pay ${naira(tier.price * qty)}`) : `Register${qty > 1 ? ` ${qty} people` : ""}`}</Button>
                  {tier?.paid && event.refundPolicy && <p className="text-center text-xs text-muted-foreground">Refunds: {event.refundPolicy}</p>}
                  {tier?.paid && tier.buyable && !(payMode === "venue" && tier.reservable) && <p className="text-center text-xs text-muted-foreground">You&apos;ll pay securely with Paystack. Your {qty > 1 ? "places are" : "place is"} held for 15 minutes while you pay; your tickets arrive by email once it&apos;s done.</p>}
                </form>
              )}
          </CardContent>
        </Card>
      )}
      </div>
      </div>
    </Shell>
  );
}
