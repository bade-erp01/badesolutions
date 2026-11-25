"use client";

// Request a custom app (Standard plan; backend lib/customApps.js):
//   GET  /api/v1/billing/custom-apps   { fee, eligible, reason?, callHours, maxSlots, requests }
//   POST /api/v1/billing/custom-apps   { title, narration, users, callType, phone, slots[] } → { url } Paystack
// The ₦3,000 is the fee for sending the request, not the price of the app. Once it is paid, BADE's
// development team is emailed and the person who asked gets an acknowledgement email; the team
// confirms one of the call times. Back from Paystack: ?payment=…&customApp=1.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CalendarClock, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { safeUrl } from "@/lib/security/safeUrl";
import { useUser } from "@/components/UserProvider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG")}`;
// a datetime-local value is a Lagos time (UTC+1 all year)
const toLagosIso = (v) => (v ? `${v}:00+01:00` : "");
const lagos = (iso) =>
  new Date(iso).toLocaleString("en-NG", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const STATUS = { submitted: "Sent: we'll confirm a call", "call-scheduled": "Call booked", quoted: "Quote sent", closed: "Closed" };

export default function CustomAppsPage() {
  const { auth } = useParams() || {};
  // useUser() is { user: <the session: { user, business }> }
  const { user: session } = useUser() || {};
  const isAdmin = Boolean(session?.user?.isAdmin);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: "", narration: "", users: "", callType: "video", phone: "", slots: [""] });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const load = useCallback(() => {
    api.get("/api/v1/billing/custom-apps").then((r) => (r.ok ? setInfo(r.data) : setError(r.error || "Could not load your requests.")));
  }, []);
  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const slots = form.slots.filter(Boolean).map(toLagosIso);
    if (form.title.trim().length < 3) return setError("Give the app a name.");
    if (form.narration.trim().length < 50) return setError("Describe how the app should work (at least 50 characters).");
    if (!slots.length) return setError("Choose at least one time for the call.");
    setBusy(true);
    const r = await api.post("/api/v1/billing/custom-apps", { ...form, slots });
    const url = r.ok ? safeUrl(r.data?.url || "") : "";
    if (url && url !== "#") return window.location.assign(url); // Paystack, then back here
    setBusy(false);
    setError(r.error || r.data?.error || "The request couldn't be sent. Please try again.");
  };

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl p-6">
        <Card>
          <CardHeader>
            <CardTitle>Request a custom app</CardTitle>
            <CardDescription>Only an administrator of your business can request a custom app.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const fee = info?.fee ?? 3000;
  const maxSlots = info?.maxSlots ?? 3;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <Sparkles className="h-6 w-6" /> Request a custom app
        </h1>
        <p className="text-sm text-muted-foreground">
          Tell us how the app should work for your business and pick times for a call with BADE&apos;s development team.
          Sending the request costs {naira(fee)}. That is the request fee, not the price of the app: after the call we send you a quote.
        </p>
      </div>

      {info && !info.eligible && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-sm">{info.reason}</p>
            <Button asChild size="sm">
              <Link href={`/${auth}/V4/Settings`}>Go to Subscription</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {(!info || info.eligible) && (
        <Card>
          <CardHeader>
            <CardTitle>Your app</CardTitle>
            <CardDescription>The more you tell us, the better the call and the quote.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="ca-title">Name of the app</Label>
                <Input id="ca-title" maxLength={120} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Fleet and fuel tracker" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ca-narration">How should it work?</Label>
                <Textarea
                  id="ca-narration"
                  rows={9}
                  maxLength={5000}
                  value={form.narration}
                  onChange={(e) => set("narration", e.target.value)}
                  placeholder="Describe what people do in the app, step by step: what they record, who approves what, what reports or alerts you need, and how it should connect to your sales, stock or accounts."
                />
                <p className="text-right text-xs text-muted-foreground">{form.narration.length} / 5000</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ca-users">Who will use it? (optional)</Label>
                <Input id="ca-users" maxLength={300} value={form.users} onChange={(e) => set("users", e.target.value)} placeholder="e.g. 12 drivers, 2 fleet managers, the accountant" />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Call</Label>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Call type">
                    {[["video", "Video call"], ["phone", "Phone call"]].map(([v, l]) => (
                      <button
                        key={v}
                        type="button"
                        role="radio"
                        aria-checked={form.callType === v}
                        onClick={() => set("callType", v)}
                        className={`rounded-md border px-3 py-2 text-sm transition ${form.callType === v ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted"}`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ca-phone">Phone number for the call (optional)</Label>
                  <Input id="ca-phone" maxLength={30} value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="Your number is used if empty" />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4" /> Times that suit you (up to {maxSlots})
                </Label>
                <p className="text-xs text-muted-foreground">Monday to Friday, 9:00 to 16:30 Lagos time, from tomorrow. We confirm one of them.</p>
                {form.slots.map((v, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      type="datetime-local"
                      step={1800}
                      value={v}
                      onChange={(e) => set("slots", form.slots.map((s, j) => (j === i ? e.target.value : s)))}
                      aria-label={`Call time ${i + 1}`}
                    />
                    {form.slots.length > 1 && (
                      <Button type="button" variant="outline" size="icon" aria-label="Remove this time" onClick={() => set("slots", form.slots.filter((_, j) => j !== i))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
                {form.slots.length < maxSlots && (
                  <Button type="button" variant="outline" size="sm" onClick={() => set("slots", [...form.slots, ""])}>
                    <Plus className="mr-1 h-4 w-4" /> Another time
                  </Button>
                )}
              </div>

              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
                <p className="text-xs text-muted-foreground">You pay {naira(fee)} to send the request (not the price of the app).</p>
                <Button type="submit" disabled={busy || (info && !info.eligible)}>
                  {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Pay {naira(fee)} and send request
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Your requests</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!info && !error && <p className="text-sm text-muted-foreground">Loading…</p>}
          {info && info.requests.length === 0 && <p className="text-sm text-muted-foreground">No requests sent yet.</p>}
          {(info?.requests || []).map((r) => (
            <div key={r.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{r.title}</p>
                <Badge variant="secondary">{STATUS[r.status] || r.status}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Sent {r.paidAt ? lagos(r.paidAt) : ""} by {r.requestedBy || "an administrator"} · {r.callType === "phone" ? "phone call" : "video call"} · fee {naira(r.fee)}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">Times: {(r.slots || []).map(lagos).join(" · ")}</p>
              <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm">{r.narration}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
