"use client";

// "Send payment link" on an invoice (backend: controllers/billPayLinks.js). The customer pays the
// full balance due, or a fixed part of it when the business allows part payments (Settings →
// Payments), into the business's own Paystack account, plus Paystack's charge when the business
// passes it on. The payment arrives as a pending customer payment for the accountant to post.
// The amount is signed into the link, so a new amount means a new link (fetched again here).
//
// The link is fetched when the dialog opens ({ channel: "link", preview: true } logs nothing), so the
// Copy button writes it to the clipboard inside the click itself — browsers refuse a clipboard write
// that only happens after a network wait. The copy is then logged on the invoice.

import { useEffect, useRef, useState } from "react";
import { LinkIcon } from "@heroicons/react/24/solid";
import { Mail, MessageSquare, MessageCircle, Copy, Check, Loader2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import api from "@/lib/api";
import useSWR from "swr";
import { billPaymentsKey, billPaymentsFetcher } from "@/app/Components/InvoicePayments";
import { ErrorMessage, SuccessToast } from "../../../Functions/Mics";

const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function SendPayLink({ bill }) {
  const cust = bill?.customer && typeof bill.customer === "object" ? bill.customer : {};
  const due = Number(bill?.grandTotal || 0) - Number(bill?.paymentMethod || 0);
  const defaultChannel = cust.Email ? "email" : cust.phone ? "sms" : "";

  // what is still due after posted AND pending payments (the invoice's Payments card shares it)
  const { data: pays, mutate: refreshPays } = useSWR(billPaymentsKey(bill?._id), billPaymentsFetcher);
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState(defaultChannel);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  const [loadingLink, setLoadingLink] = useState(false);
  const [warning, setWarning] = useState(""); // a send that failed (the link is still there to copy)
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const inputRef = useRef(null);
  const loggedCopy = useRef(false);
  // the full balance or a fixed part; what the current link asks for ({ amount, fee, charge, due, part })
  const [mode, setMode] = useState("full");
  const [fixed, setFixed] = useState("");
  const [amountError, setAmountError] = useState("");
  const [terms, setTerms] = useState(null);
  const [quote, setQuote] = useState(null);
  const seq = useRef(0);
  const choice = () => (mode === "fixed" ? { mode: "fixed", amount: Number(fixed) } : {});

  const options = [
    ...(cust.Email ? [{ value: "email", label: "Email", detail: cust.Email, Icon: Mail }] : []),
    ...(cust.phone
      ? [
          { value: "sms", label: "SMS", detail: cust.phone, Icon: MessageSquare },
          { value: "whatsapp", label: "WhatsApp", detail: cust.phone, Icon: MessageCircle },
        ]
      : []),
  ];

  // a new link for the amount chosen; only the latest answer counts
  const loadLink = async (body = {}) => {
    const n = ++seq.current;
    setLoadingLink(true);
    setUrl("");
    setCopied(false);
    loggedCopy.current = false;
    const r = await api.post(`/api/Bill/${bill._id}/payLink`, { channel: "link", preview: true, ...body });
    if (n !== seq.current) return;
    setLoadingLink(false);
    if (r.ok && r.data?.url) {
      setUrl(r.data.url);
      setQuote(r.data);
      if (r.data.terms) setTerms(r.data.terms);
      setAmountError("");
    } else if (body.mode === "fixed" && r.status === 400) {
      setQuote(null);
      setAmountError(r.data?.error || r.error || "Check the amount.");
    } else setLinkError(r.data?.error || r.error || "The payment link could not be made.");
  };

  // a fixed amount: a new link once the typing stops
  useEffect(() => {
    if (!open || mode !== "fixed") return undefined;
    if (!(Number(fixed) > 0)) {
      seq.current++;
      setUrl("");
      setQuote(null);
      setLoadingLink(false);
      setAmountError(fixed === "" ? "" : "Enter an amount above ₦0.");
      return undefined;
    }
    const t = setTimeout(() => loadLink({ mode: "fixed", amount: Number(fixed) }), 500);
    return () => clearTimeout(t);
  }, [fixed, mode, open]);

  const pickMode = (m) => {
    if (m === mode) return;
    setMode(m);
    setAmountError("");
    if (m === "full") loadLink();
  };

  const onOpenChange = (v) => {
    if (busy) return;
    setOpen(v);
    if (v) {
      setChannel(defaultChannel);
      setUrl("");
      setLinkError("");
      setWarning("");
      setCopied(false);
      setCopyError(false);
      loggedCopy.current = false;
      setMode("full");
      setFixed("");
      setAmountError("");
      setQuote(null);
      loadLink();
    }
  };

  // runs synchronously in the click: the Clipboard API where allowed, else select the field + execCommand
  const copy = () => {
    if (!url) return;
    const fallback = () => {
      const el = inputRef.current;
      if (!el) return false;
      el.focus();
      el.select();
      el.setSelectionRange(0, url.length);
      let ok = false;
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      return ok;
    };
    const done = (ok) => {
      if (!ok) return setCopyError(true);
      setCopyError(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      if (!loggedCopy.current) {
        loggedCopy.current = true;
        api.post(`/api/Bill/${bill._id}/payLink`, { channel: "link", ...choice() }).catch(() => {});
      }
    };
    if (window.isSecureContext && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(() => done(true), () => done(fallback()));
    } else {
      done(fallback());
    }
  };

  const send = async () => {
    if (!channel) return;
    setBusy(true);
    setWarning("");
    const r = await api.post(`/api/Bill/${bill._id}/payLink`, { channel, ...choice() });
    setBusy(false);
    if (!r.ok) {
      if (r.data?.url) {
        setUrl(r.data.url);
        setWarning(`${r.data?.error || "The link could not be sent."} You can copy the link below and share it yourself.`);
        return;
      }
      setOpen(false);
      return ErrorMessage(r.data?.error || r.error || "The link could not be sent.");
    }
    setOpen(false);
    refreshPays();
    SuccessToast(r.data.message || "Payment link sent");
  };

  const who = cust.Username || bill?.customerName || "The customer";

  // nothing left to pay: posted and pending payments cover the balance
  if (pays && !(pays.dueNow > 0) && !open) {
    return pays.pending > 0 ? (
      <span className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-900 sm:text-sm">
        Paid online, awaiting confirmation
      </span>
    ) : null;
  }

  return (
    <>
      <button
        title="Send the customer a link to pay this invoice online"
        onClick={() => onOpenChange(true)}
        className="inline-flex items-center gap-2 px-3 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm transition"
      >
        <LinkIcon className="w-4 h-4 sm:w-5 sm:h-5" />
        <span>Send payment link</span>
      </button>

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md" showCloseButton={!busy}>
          <DialogHeader>
            <DialogTitle>Send payment link</DialogTitle>
            <DialogDescription>
              {who} pays online with Paystack.{" "}
              {terms?.autoPost
                ? "Once Paystack confirms it, the payment is posted automatically."
                : "The payment then waits for an accountant to confirm and post it."}
            </DialogDescription>
          </DialogHeader>

          {/* how much: the balance, or a fixed part when the business allows part payments */}
          {terms?.partial && !linkError && (
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Amount</p>
              <div role="radiogroup" aria-label="Amount to ask for" className="grid grid-cols-2 gap-2">
                {[
                  { value: "full", label: "Full balance", detail: naira(quote?.due ?? due) },
                  { value: "fixed", label: "Part payment", detail: `From ${naira(terms.min)}` },
                ].map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={mode === o.value}
                    disabled={busy}
                    onClick={() => pickMode(o.value)}
                    className={cn(
                      "rounded-lg border p-2.5 text-left transition outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                      mode === o.value ? "border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600" : "hover:bg-muted/60"
                    )}
                  >
                    <span className="block text-sm font-medium">{o.label}</span>
                    <span className="block text-xs text-muted-foreground">{o.detail}</span>
                  </button>
                ))}
              </div>
              {mode === "fixed" && (
                <div className="space-y-1">
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₦</span>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      autoFocus
                      placeholder="Amount the customer pays now"
                      value={fixed}
                      disabled={busy}
                      onChange={(e) => setFixed(e.target.value)}
                      className="pl-7"
                      aria-label="Part payment amount"
                    />
                  </div>
                  {amountError && <p className="text-xs text-red-700">{amountError}</p>}
                </div>
              )}
            </div>
          )}

          {/* what the customer is asked to pay */}
          {quote && !linkError && !amountError && (
            <div className="rounded-md border bg-muted/40 p-3 text-sm space-y-1">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">{quote.part ? "Part payment" : "Balance due"}</span>
                <span className="font-medium">{naira(quote.amount)}</span>
              </div>
              {quote.fee > 0 && (
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Paystack charge (paid by the customer)</span>
                  <span>{naira(quote.fee)}</span>
                </div>
              )}
              {quote.fee > 0 && (
                <div className="flex justify-between gap-3 border-t pt-1">
                  <span className="font-medium">Customer pays</span>
                  <span className="font-semibold">{naira(quote.charge)}</span>
                </div>
              )}
              {quote.part && <p className="text-xs text-muted-foreground">{naira(Math.max(quote.due - quote.amount, 0))} stays due on the invoice.</p>}
            </div>
          )}

          {/* the link itself, to copy and share */}
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Payment link</p>
            {linkError ? (
              <div className="flex gap-2 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{linkError}</p>
              </div>
            ) : (
              <div className="flex h-10 items-center rounded-md border bg-muted/40 pl-3 pr-1 focus-within:ring-2 focus-within:ring-ring">
                {mode === "fixed" && !url && !loadingLink ? (
                  <span className="flex-1 text-xs text-muted-foreground">Enter the amount to make the link</span>
                ) : loadingLink ? (
                  <span className="flex flex-1 items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Preparing the link…
                  </span>
                ) : (
                  <input
                    ref={inputRef}
                    readOnly
                    value={url}
                    onFocus={(e) => e.target.select()}
                    aria-label="Payment link"
                    className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none"
                  />
                )}
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 shrink-0"
                  disabled={!url}
                  onClick={copy}
                  title={copied ? "Copied" : "Copy link"}
                  aria-label="Copy link"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            )}
            {copyError && (
              <p className="text-xs text-red-700">Couldn&apos;t copy automatically. The link is selected: press Ctrl+C (or long-press → Copy).</p>
            )}
          </div>

          {warning && (
            <div className="flex gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{warning}</p>
            </div>
          )}

          {options.length > 0 && !linkError && (
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Or send it to the customer</p>
              <div role="radiogroup" aria-label="How to send the link" className="grid gap-2">
                {options.map(({ value, label, detail, Icon }) => {
                  const selected = channel === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={busy}
                      onClick={() => setChannel(value)}
                      className={cn(
                        "flex items-center gap-3 rounded-lg border p-3 text-left transition outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                        selected ? "border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600" : "hover:bg-muted/60"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-md",
                          selected ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{label}</span>
                        <span className="block truncate text-xs text-muted-foreground">{detail}</span>
                      </span>
                      <span
                        className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                          selected ? "border-emerald-600" : "border-muted-foreground/40"
                        )}
                      >
                        {selected && <span className="h-2 w-2 rounded-full bg-emerald-600" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="secondary" disabled={busy} onClick={() => setOpen(false)}>
              {options.length > 0 && !linkError ? "Cancel" : "Close"}
            </Button>
            {options.length > 0 && !linkError && (
              <Button disabled={busy || !channel || (mode === "fixed" && (!url || loadingLink || Boolean(amountError)))} onClick={send} className="bg-emerald-600 hover:bg-emerald-700">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {busy ? "Sending…" : "Send"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
