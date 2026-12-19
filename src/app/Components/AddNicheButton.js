"use client";

// Add another niche (Settings, admins only; the backend checks) to a business that signed up by
// niche (backend lib/niches.js): e.g. Retail & distribution for an HR business, to get Stores,
// Products, CRM and Cash Register. The price comes from the backend (GET
// /api/v1/billing/niches/:niche): the monthly difference for every month left until the renewal.
// Paying opens Paystack; the apps are installed once the payment is confirmed.

import { useEffect, useState } from "react";
import { Loader2, PlusCircle } from "lucide-react";
import api from "@/lib/api";
import { safeUrl } from "@/lib/security/safeUrl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const naira = (n) => `₦${Math.round(Number(n) || 0).toLocaleString("en-NG")}`;

export default function AddNicheButton({ business }) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState(null);
  const [pick, setPick] = useState("");
  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const have = business?.niches || [];

  useEffect(() => {
    if (!open) return;
    setError("");
    setPick("");
    setQuote(null);
    api.get("/api/v1/niches").then((r) => {
      if (r.ok) setOptions((r.data?.niches || []).filter((n) => n.selfServe && !have.includes(n.id)));
      else setError(r.error || "Could not load the options.");
    });
  }, [open]);

  useEffect(() => {
    if (!pick) return;
    setQuote(null);
    setError("");
    api.get(`/api/v1/billing/niches/${encodeURIComponent(pick)}`).then((r) => {
      if (r.ok) setQuote(r.data);
      else setError(r.error || "Could not get the price.");
    });
  }, [pick]);

  if (business?.subscriptionplan !== "Niche") return null;

  const pay = async () => {
    if (busy || !quote?.available) return;
    setBusy(true);
    setError("");
    const r = await api.post(`/api/v1/billing/niches/${encodeURIComponent(pick)}`);
    const url = r.ok ? safeUrl(r.data?.url || "") : "";
    if (url && url !== "#") {
      window.location.assign(url); // Paystack checkout, then back to the app
      return;
    }
    setBusy(false);
    setError(r.data?.error || r.error || "Could not start the payment.");
  };

  return (
    <>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <PlusCircle className="mr-2 h-4 w-4" /> Add more to BADE
      </Button>
      <Dialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Use BADE for more</DialogTitle>
            <DialogDescription>Add another area of your business. Its apps are installed as soon as you pay.</DialogDescription>
          </DialogHeader>
          {!options && !error && (
            <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          )}
          {options && options.length === 0 && <p className="text-sm text-muted-foreground">You already have everything you can add here. For E.R.P., talk to our sales team.</p>}
          {options && options.length > 0 && (
            <div className="grid gap-2" role="radiogroup" aria-label="What to add">
              {options.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  role="radio"
                  aria-checked={pick === n.id}
                  onClick={() => setPick(n.id)}
                  className={`rounded-lg border p-3 text-left text-sm transition ${pick === n.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted"}`}
                >
                  <span className="block font-medium">{n.name}</span>
                  <span className="block text-xs text-muted-foreground">{n.description} {naira(n.monthly)} a month.</span>
                </button>
              ))}
            </div>
          )}
          {pick && !quote && !error && <div className="flex justify-center py-2"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>}
          {quote && !quote.available && <p className="text-sm text-muted-foreground">{quote.reason}</p>}
          {quote?.available && (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span>Difference per month (VAT included)</span><span className="font-medium">{naira(quote.monthlyDifference)}</span></div>
              <div className="flex justify-between"><span>Months left until {quote.endDate}</span><span className="font-medium">{quote.months}</span></div>
              <div className="flex justify-between border-t pt-2 text-base"><span className="font-semibold">To pay now</span><span className="font-semibold">{naira(quote.amount)}</span></div>
              <p className="text-xs text-muted-foreground">
                From your next renewal your {quote.cycle} price goes up by {naira(quote.renewalIncrease)}.{quote.extraUsers > 0 ? ` You also get ${quote.extraUsers} more user${quote.extraUsers === 1 ? "" : "s"}.` : ""}
              </p>
            </div>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
            <Button type="button" onClick={pay} disabled={busy || !quote?.available}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Pay {quote?.available ? naira(quote.amount) : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
