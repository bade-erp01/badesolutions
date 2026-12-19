"use client";

// Renew (or start paying after the free month): monthly or yearly (on the older plans a year costs
// 11 months; a business on niches pays 12, with 5% off its first 2 yearly payments).
//   GET  /api/v1/billing/subscription/quote   this business's prices, discounts included
//   GET  /api/v1/plans                        the older plans' "one month free" saving (lib/plans.js)
//   POST /api/v1/billing/subscription { cycle, useAdCredit, endDate }   → { url } Paystack; the backend
//        prices it. Ad earnings (Settings → Online store) can pay part; { applied } when they pay it all.
// Works after the subscription has ended too. Switching cycle is priced from scratch with the
// business's extra users; a special price can only renew as it is (the backend says so).

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorMessage, SuccessToast } from "../../../Functions/Mics";
import { safeUrl } from "@/lib/security/safeUrl";
import { planLabel } from "@/lib/niches";

const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG")}`;

const RenewButton = ({ business }) => {
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState(null);
  const [quote, setQuote] = useState(null);
  const [cycle, setCycle] = useState(business?.billingCycle === "monthly" ? "monthly" : "yearly");
  const [busy, setBusy] = useState(false);
  const [useCredit, setUseCredit] = useState(true);
  const planName = String(business?.subscriptionplan || "").trim();
  const current = business?.billingCycle === "monthly" ? "monthly" : "yearly";
  const freeMonth = Boolean(business?.trial && ["active", "ended"].includes(business.trial.status));

  useEffect(() => {
    if (!open) return;
    api.get("/api/v1/billing/subscription/quote").then((r) => setQuote(r.ok ? r.data : null));
    if (!plan && planName !== "Niche") api.get("/api/v1/plans").then((r) => setPlan(r.ok ? (r.data?.plans || []).find((p) => p.name === planName) || null : null));
  }, [open, plan, planName]);

  // what this business pays now for each cycle (the backend prices it, discounts included)
  const priceOf = (c) => {
    if (quote?.[c]) return quote[c].amount;
    if (c === current && !freeMonth && Number(business?.SubcriptionAmount) > 0) return Number(business.SubcriptionAmount);
    return plan ? (c === "monthly" ? plan.monthly : plan.yearly) : null;
  };
  const yearlyNote = () => {
    const y = quote?.yearly;
    if (y?.discount > 0) return `per year: ${naira(y.discount)} off (full price ${naira(y.full)})`;
    return plan ? `per year: one month free (save ${naira(plan.yearlySaving)})` : "per year";
  };

  // ad earnings this renewal can use (the backend works it out)
  const credit = Number(quote?.[cycle]?.adCredit) || 0;
  const withCredit = credit > 0 && useCredit;
  const toPay = withCredit ? quote[cycle].toPay : priceOf(cycle);
  const exact = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;

  const pay = async () => {
    setBusy(true);
    const r = await api.post("/api/v1/billing/subscription", { cycle, ...(withCredit ? { useAdCredit: true, endDate: quote.endDate } : {}) });
    setBusy(false);
    if (r.ok && r.data?.applied) {
      setOpen(false);
      SuccessToast(r.data.message);
      setTimeout(() => window.location.reload(), 2500); // the new end date everywhere
      return;
    }
    const url = r.ok ? safeUrl(r.data?.url || "") : "";
    if (url && url !== "#") return window.location.assign(url); // Paystack, then back to the app
    ErrorMessage(r.error || r.data?.error || "Could not start the payment.");
  };

  return (
    <>
      <span
        onClick={() => setOpen(true)}
        className="group relative inline-flex cursor-pointer items-center justify-center overflow-hidden rounded-full bg-black/50 px-8 py-3 font-semibold text-white shadow-lg transition-transform duration-300 hover:scale-105"
      >
        <span className="absolute inset-0 bg-white opacity-0 transition-opacity group-hover:opacity-10"></span>
        {freeMonth ? "Pay to continue" : "Renew Subscription"}
      </span>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{freeMonth ? "Keep using BADE" : "Renew your subscription"}</DialogTitle>
            <DialogDescription>
              {planName === "Niche" ? planLabel(business) : `${planName} plan`}. {freeMonth ? "Everything from your free month stays. " : ""}Choose how you pay; you can switch at your next renewal.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="How you pay">
            {["monthly", "yearly"].map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={cycle === c}
                onClick={() => setCycle(c)}
                className={`rounded-md border p-3 text-left transition ${cycle === c ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted"}`}
              >
                <span className="block font-medium capitalize">{c}</span>
                <span className="block text-lg font-bold">{priceOf(c) != null ? naira(priceOf(c)) : "…"}</span>
                <span className="block text-xs text-muted-foreground">
                  {c === "monthly" ? "per month" : yearlyNote()}
                </span>
              </button>
            ))}
          </div>
          {cycle !== current && !freeMonth && <p className="text-xs text-muted-foreground">You pay {cycle} from now on. The price includes your extra users.</p>}
          {credit > 0 && (
            <div className="space-y-2 rounded-md border p-3 text-sm">
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" className="h-4 w-4" checked={useCredit} disabled={busy} onChange={(e) => setUseCredit(e.target.checked)} />
                Use {exact(credit)} of your ad earnings
              </label>
              <p className="flex justify-between font-medium"><span>You pay now</span><span className="tabular-nums">{exact(toPay)}</span></p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
            <Button onClick={pay} disabled={busy}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}{withCredit && toPay === 0 ? "Renew with ad earnings" : "Continue to payment"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default RenewButton;
