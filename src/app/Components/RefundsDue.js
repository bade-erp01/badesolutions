"use client";

// Online payments waiting for a refund (backend: lib/payments/refunds.js, GET /api/payments/refunds-due):
// Paystack payments on orders that won't be fulfilled, till payments that arrived with no sale
// made, and refunds that need another click (Paystack refused or didn't answer). Shown to
// accountants, the CFO and administrators only; empty for everyone else.

import { useParams } from "next/navigation";
import Link from "next/link";
import useSWR from "swr";
import Swal from "sweetalert2";
import moment from "moment";
import { AlertTriangle } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Encrypt, plsWait, ErrorMessage, SuccessToast } from "../../../Functions/Mics";
import { escapeHtml } from "@/lib/security/escapeHtml";

export const refundsDueKey = "/api/payments/refunds-due";
const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fetcher = async (url) => {
  const r = await api.get(url);
  if (!r.ok) throw new Error(r.data?.error || r.error || "Could not load the refunds due");
  return r.data;
};
const STATE = {
  failed: "last attempt failed",
  unknown: "Paystack didn't answer: try again",
  sent: "refunded on Paystack: finish the books",
  requesting: "in progress",
  booking: "in progress",
};

export default function RefundsDue() {
  const params = useParams();
  const { data, mutate } = useSWR(refundsDueKey, fetcher, { revalidateOnFocus: true });
  if (!data || !data.count) return null;

  const refundTill = async (item) => {
    const result = await Swal.fire({
      title: `Refund ${naira(item.total)} with Paystack?`,
      html: `No sale was made for this till payment (${escapeHtml(item.reason || "refund due")}). Paystack returns everything the customer paid; it keeps its charge, which is booked to Bank Charges.`,
      input: "text",
      inputLabel: "Reason (optional)",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Refund",
      confirmButtonColor: "#dc2626",
    });
    if (!result.isConfirmed) return;
    plsWait("Asking Paystack to refund…");
    const r = await api.post(`/api/payments/pos-intent/${item.id}/refund`, { reason: result.value || "" }, { headers: { "idempotency-key": `refund-pos-${item.id}-${Date.now()}` } });
    if (r.ok && r.data?.message) SuccessToast(r.data.message);
    else ErrorMessage(r.data?.error || r.error || "The refund could not be completed.");
    mutate();
  };

  return (
    <Card className="border-amber-300 bg-amber-50/60 shadow-sm">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-600" />
          <h2 className="font-semibold">Refunds due ({data.count})</h2>
        </div>
        <p className="text-xs text-muted-foreground">Customers who paid online for something they won&apos;t get. Open a payment and click Refund; Paystack returns the money.</p>
        <ul className="divide-y rounded-md border bg-background">
          {data.payments.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
              <div>
                <Link href={`/${params.auth}/V4/${params.Module}/${params.Module}/${Encrypt(p.id)}`} className="font-medium text-blue-600 break-all">
                  {String(p.reference || "").toUpperCase()}
                </Link>
                <span className="block text-xs text-muted-foreground">
                  {p.invoice ? `Order / invoice ${p.invoice} · ` : ""}{p.status}{p.paidOn ? ` · ${typeof p.paidOn === "string" && p.paidOn.length === 10 ? p.paidOn : moment(p.paidOn).format("DD MMM YYYY")}` : ""}
                  {p.refund && STATE[p.refund.status] ? ` · ${STATE[p.refund.status]}` : ""}
                </span>
              </div>
              <span className="font-bold tabular-nums">{naira(p.amount)}</span>
            </li>
          ))}
          {data.pos.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
              <div>
                <span className="font-medium break-all">P.O.S {String(x.reference || "").toUpperCase()}</span>
                <span className="block text-xs text-muted-foreground">
                  {x.cashier ? `${x.cashier} · ` : ""}{x.at ? moment(x.at).format("DD MMM YYYY, hh:mm A") : ""} · {x.reason || "no sale made"}
                  {x.refund && STATE[x.refund.status] ? ` · ${STATE[x.refund.status]}` : ""}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold tabular-nums">{naira(x.total)}</span>
                <Button size="sm" variant="outline" className="border-red-300 text-red-700 hover:bg-red-50" onClick={() => refundTill(x)}>Refund</Button>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
