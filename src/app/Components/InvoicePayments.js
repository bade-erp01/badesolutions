"use client";

// The payments on one invoice / order / POS sale (backend: lib/payments/view.js billPayments,
// GET /api/Bill/:id/payments): the total, what is posted, what awaits confirmation, the balance,
// and each payment. Shared through SWR with SendPayLink, which hides itself once nothing is due.

import useSWR from "swr";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CreditCard, RefreshCw } from "lucide-react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const amountText = (n, symbol) => `${symbol}${Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const naira = (n) => amountText(n, "₦"); // Paystack's own charges are always naira

export const billPaymentsKey = (billId) => (billId ? `/api/Bill/${billId}/payments` : null);
export const billPaymentsFetcher = async (url) => {
  const r = await api.get(url);
  if (!r.ok) throw new Error(r.data?.error || r.error || "Could not load the payments");
  return r.data;
};

export const CHANNEL_LABELS = { erp: "Recorded in BADE", paylink: "Payment link", subscription: "Subscription", contract: "Contract", pos: "POS", event: "Event tickets", store: "Online store" };
export const METHOD_LABELS = { cash: "Cash", transfer: "Transfer", card: "Card", paystack: "Paystack" };
const STATUS = {
  posted: { label: "Posted", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  pending: { label: "Awaiting confirmation", className: "bg-amber-100 text-amber-800 border-amber-200" },
  Reversed: { label: "Reversed", className: "bg-orange-100 text-orange-800 border-orange-200" },
};

export default function InvoicePayments({ billId, currency = "₦" }) {
  const money = (n) => amountText(n, currency);
  const { auth } = useParams();
  const { data, error, isValidating, mutate } = useSWR(billPaymentsKey(billId), billPaymentsFetcher, { revalidateOnFocus: true });

  if (error && !data) return null;
  if (!data) {
    return <div className="h-24 animate-pulse rounded-xl bg-muted print:hidden" aria-label="Loading payments" />;
  }

  return (
    <Card className="print:hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <CardTitle className="flex items-center gap-2 text-base"><CreditCard className="h-4 w-4" /> Payments</CardTitle>
        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => mutate()} aria-label="Refresh payments">
          <RefreshCw className={`h-3.5 w-3.5 ${isValidating ? "animate-spin" : ""}`} />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Figure label="Invoice total" value={money(data.total)} />
          <Figure label="Paid (posted)" value={money(data.paid)} />
          <Figure label="Awaiting confirmation" value={money(data.pending)} muted={!data.pending} />
          <Figure label="Balance" value={money(data.balance)} strong />
        </dl>
        {data.pending > 0 && (
          <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-900">
            {money(data.pending)} has been received and is waiting for an accountant to confirm it. {data.dueNow > 0 ? `${money(data.dueNow)} is still to be paid.` : "Nothing else is due."}
          </p>
        )}
        {data.payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No payments on this invoice yet.</p>
        ) : (
          <ul className="divide-y rounded-md border text-sm">
            {data.payments.map((p) => {
              const st = STATUS[p.status] || { label: p.status || "—", className: "" };
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
                  <Link href={`/${auth}/V4/payment/payment/${p.id}`} className="font-medium text-primary hover:underline break-all">{p.reference || "—"}</Link>
                  <span className="text-muted-foreground">{p.date || ""}</span>
                  <span className="text-muted-foreground">{[CHANNEL_LABELS[p.channel], METHOD_LABELS[p.method]].filter(Boolean).join(" · ")}</span>
                  {p.online?.customerFee > 0 && <span className="text-xs text-muted-foreground">+ {naira(p.online.customerFee)} Paystack charge paid by the customer</span>}
                  {p.online?.paystackFee > 0 && <span className="text-xs text-muted-foreground">Paystack kept {naira(p.online.paystackFee)}</span>}
                  <span className="ml-auto flex items-center gap-2">
                    <Badge variant="outline" className={st.className}>{p.reversal ? "Reversal" : st.label}</Badge>
                    <span className={`font-semibold tabular-nums ${p.amount < 0 ? "text-orange-700" : ""}`}>{money(p.amount)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function Figure({ label, value, strong = false, muted = false }) {
  return (
    <div className="rounded-md border p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`mt-1 tabular-nums ${strong ? "text-lg font-semibold" : "font-medium"} ${muted ? "text-muted-foreground" : ""}`}>{value}</dd>
    </div>
  );
}
