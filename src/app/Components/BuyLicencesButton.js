"use client";

// Buy extra user licences: Paystack checkout for N users (admins only; the backend checks).
// Only the time left until the next renewal is charged; the renewal then includes the users
// (GET /api/v1/billing/licences/quote, backend lib/plans.js licenceQuote; the backend also
// decides what is charged). After paying, Paystack returns to the app and PaymentReturnNotice
// shows the result; admins also get an in-app notification when the licences are added.

import { useEffect, useState } from "react";
import { Loader2, UserPlus } from "lucide-react";

import api from "@/lib/api";
import { safeUrl } from "@/lib/security/safeUrl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const MAX_USERS = 200;
const naira = (n) => `₦${Math.round(Number(n) || 0).toLocaleString("en-NG")}`;
const day = (d) => (d ? new Date(`${d}T12:00:00+01:00`).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "");

// eslint-disable-next-line no-unused-vars
export default function BuyLicencesButton({ plan, label = "Buy licences", size = "sm", variant = "outline" }) {
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState("1");
  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const n = Number(users);
  const valid = Number.isInteger(n) && n >= 1 && n <= MAX_USERS;

  useEffect(() => {
    if (!open || !valid) return;
    let cancelled = false;
    setQuote(null);
    const t = setTimeout(() => {
      api.get(`/api/v1/billing/licences/quote?users=${n}`).then((r) => {
        if (!cancelled) setQuote(r.ok ? r.data : { available: false, reason: r.error || "Could not load the price." });
      });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [open, n, valid]);

  const pay = async () => {
    if (!valid || busy || !quote?.available) return;
    setBusy(true);
    setError("");
    const r = await api.post("/api/v1/billing/licences", { users: n });
    const url = r.ok ? safeUrl(r.data?.url || "") : "";
    if (url && url !== "#") {
      window.location.assign(url); // Paystack checkout, then back to the app
      return;
    }
    setBusy(false);
    setError(r.error || "Could not start the payment.");
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); setError(""); }}>
      <DialogTrigger asChild>
        <Button size={size} variant={variant}>
          <UserPlus className="mr-1.5 h-4 w-4" /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Buy user licences</DialogTitle>
          <DialogDescription>
            Each licence lets you add one more user. You pay only for the time left until your next renewal; from then on
            your renewal includes them.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="licence-users">Number of users</Label>
          <Input
            id="licence-users"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_USERS}
            value={users}
            onChange={(e) => setUsers(e.target.value)}
          />
          {!valid && <p className="text-xs text-red-600">Enter a whole number from 1 to {MAX_USERS}.</p>}
        </div>

        <div className="rounded-lg border bg-muted/40 p-3 text-sm">
          {!quote && <span className="text-muted-foreground">Loading price…</span>}
          {quote && !quote.available && <span className="text-red-600">{quote.reason}</span>}
          {quote?.available && (
            <div className="space-y-1">
              <div className="flex justify-between gap-2 text-muted-foreground">
                <span>
                  {quote.daysLeft} of {quote.periodDays} days left until {day(quote.endDate)}
                </span>
              </div>
              <div className="flex justify-between gap-2 font-semibold">
                <span>Pay now</span>
                <span>{naira(quote.amount)}</span>
              </div>
              <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                <span>Added to each {quote.cycle === "monthly" ? "monthly" : "yearly"} renewal (VAT included)</span>
                <span>{naira(quote.renewalIncrease)}</span>
              </div>
            </div>
          )}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={pay} disabled={!valid || busy || !quote?.available}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Pay with Paystack
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
