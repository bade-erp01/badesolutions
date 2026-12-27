"use client";

// Public pay page: a customer pays a subscription invoice, a contract instalment or an ordinary
// invoice (a link sent from the bill page) into the business's own Paystack account (backend:
// lib/subscriptions/payments.js). The signed token in the link is the permission; nobody logs in.

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { FileText, Loader2, Lock } from "lucide-react";
import api, { API_URL } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function PayPage() {
  const { token } = useParams();
  const [info, setInfo] = useState(null);
  const [problem, setProblem] = useState("");
  const [email, setEmail] = useState("");
  const [saveCard, setSaveCard] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    api.get(`/api/v1/pay/${encodeURIComponent(token)}`).then((r) => {
      if (!live) return;
      if (!r.ok) setProblem(r.data?.error || r.error || "This payment link can't be opened.");
      else setInfo(r.data);
    });
    return () => { live = false; };
  }, [token]);

  const pay = async () => {
    setBusy(true);
    const r = await api.post(`/api/v1/pay/${encodeURIComponent(token)}/start`, { saveCard, ...(info.needsEmail ? { email } : {}) });
    if (!r.ok || !r.data?.url) {
      setBusy(false);
      setProblem(r.data?.error || r.error || "The payment could not be started.");
      return;
    }
    window.location.assign(r.data.url);
  };

  return (
    <main className="min-h-dvh flex items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-sm space-y-5">
        {!info && !problem && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
        )}
        {problem && <p className="text-sm text-destructive">{problem}</p>}
        {info && (
          <>
            <div>
              <p className="text-sm text-muted-foreground">{info.business}</p>
              <h1 className="text-xl font-semibold mt-1">{info.what}</h1>
              {info.customer && <p className="text-sm text-muted-foreground mt-1">For {info.customer}</p>}
              {info.invoicePdf && (
                <a
                  href={`${API_URL}/api/v1/pay/${encodeURIComponent(token)}/invoice.pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm text-primary underline underline-offset-4 mt-2"
                >
                  <FileText className="h-4 w-4" /> View / download the invoice (PDF)
                </a>
              )}
            </div>
            {info.paid ? (
              <p className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 p-3 text-sm">
                {info.awaitingConfirmation > 0
                  ? `Your payment of ${naira(info.awaitingConfirmation)} has been received and is waiting for ${info.business} to confirm it. Thank you.`
                  : "This is already paid. Thank you."}
              </p>
            ) : (
              <>
                {info.awaitingConfirmation > 0 && (
                  <p className="text-xs text-muted-foreground">{naira(info.awaitingConfirmation)} already received is waiting for {info.business} to confirm it.</p>
                )}
                <div className="rounded-lg bg-muted p-4">
                  <p className="text-sm text-muted-foreground">{info.part ? "Part payment requested" : "Amount to pay"}</p>
                  <p className="text-3xl font-bold mt-1">{naira(info.charge ?? info.amount)}</p>
                  {info.lines?.length > 1 && (
                    <ul className="mt-3 max-h-56 space-y-1 overflow-y-auto border-t pt-3 text-sm">
                      {info.lines.map((l, i) => (
                        <li key={i} className="flex justify-between gap-3">
                          <span className="min-w-0 break-words text-muted-foreground">{l.what}</span>
                          <span className="tabular-nums">{naira(l.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {(info.part || info.fee > 0) && (
                    <dl className="mt-3 space-y-1 border-t pt-3 text-sm">
                      {info.part && (
                        <div className="flex justify-between gap-3">
                          <dt className="text-muted-foreground">Invoice balance</dt>
                          <dd>{naira(info.balance)}</dd>
                        </div>
                      )}
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">{info.part ? "Paying now" : "Amount due"}</dt>
                        <dd>{naira(info.amount)}</dd>
                      </div>
                      {info.fee > 0 && (
                        <div className="flex justify-between gap-3">
                          <dt className="text-muted-foreground">Paystack charge</dt>
                          <dd>{naira(info.fee)}</dd>
                        </div>
                      )}
                      {info.part && (
                        <p className="pt-1 text-xs text-muted-foreground">{naira(Math.max(info.balance - info.amount, 0))} stays due on the invoice after this payment.</p>
                      )}
                    </dl>
                  )}
                </div>
                {info.needsEmail && (
                  <div className="space-y-2">
                    <Label htmlFor="email">Your email (for the receipt)</Label>
                    <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
                  </div>
                )}
                {info.canSaveCard && (
                  <label className="flex items-start gap-3 text-sm cursor-pointer">
                    <Checkbox checked={saveCard} onCheckedChange={(v) => setSaveCard(Boolean(v))} className="mt-0.5" />
                    <span>
                      Save my card with Paystack and charge it automatically for my next invoices or instalments from {info.business}.
                      <span className="block text-xs text-muted-foreground mt-1">You can ask {info.business} to remove the card at any time.</span>
                    </span>
                  </label>
                )}
                {info.cardOnFile && <p className="text-xs text-muted-foreground">Card on file: {info.cardOnFile}</p>}
                <Button className="w-full h-11" onClick={pay} disabled={busy || (info.needsEmail && !email.trim())}>
                  {busy ? "Opening Paystack…" : `Pay ${naira(info.charge ?? info.amount)}`}
                </Button>
              </>
            )}
            {info.returnUrl && (
              <a href={info.returnUrl} className="block text-center text-sm text-primary underline underline-offset-4">
                {info.paid ? `Back to ${info.business}` : `Back to ${info.business} (pay later)`}
              </a>
            )}
            <p className="flex items-center gap-2 text-xs text-muted-foreground"><Lock className="h-3.5 w-3.5" /> Secured by Paystack. Your card details never reach {info.business} or BADE.</p>
          </>
        )}
      </div>
    </main>
  );
}
