"use client";

// An event's paid orders (backend lib/events/refunds.js): buyers, their tickets and refunds.
// Accountants, the CFO and administrators refund (some tickets or the whole order); a refund whose
// answer was lost or whose books failed is finished with "Try again"; a cancelled event has
// "Refund all". Nothing is refunded twice: the server claims every ticket first.
//   GET /api/events/:id/orders   POST /api/events/orders/:id/refund   POST /api/events/:id/refund-all

import { useCallback, useEffect, useState } from "react";
import { Loader2, RotateCcw, Undo2 } from "lucide-react";
import Swal from "sweetalert2";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { escapeHtml } from "@/lib/security/escapeHtml";
import { lagosWhen, naira } from "./shared";

const ORDER_STATUS = { paid: ["Paid", "default"], "refund-due": ["Refund due", "destructive"], open: ["Waiting for payment", "outline"], completing: ["Confirming", "outline"], reserved: ["Reserved · pay at venue", "secondary"], paying: ["Taking payment", "outline"], "needs-check": ["Needs checking", "destructive"] };
const HOW_PAID = { online: "online (Paystack)", door: "at the venue" };
const REFUND_STATUS = { refunded: "Refunded", sent: "Refunded by Paystack — books to finish", unknown: "No answer from Paystack", failed: "Failed", requesting: "In progress", booking: "In progress", "needs-check": "Refunded by Paystack — books stopped part-way: the accountant checks them by hand" };
const POLICY_TEXT = (p) => (p.when === "never" ? "No refunds (unless cancelled)" : p.when === "cancelled" ? "Only if the event is cancelled" : p.when === "before" ? `Until ${p.hoursBefore}h before the event` : "Any time")
  + (p.partial ? " · single tickets allowed" : " · whole orders only") + (p.feeBearer === "buyer" ? " · buyer pays Paystack's charge" : " · business pays Paystack's charge");

export default function OrdersPanel({ eventId, isAdmin, onChange }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const r = await api.get(`/api/events/${eventId}/orders`);
    if (!r.ok) return setError(r.data?.error || r.error || "Couldn't load the orders");
    setError("");
    setData(r.data);
  }, [eventId]);
  useEffect(() => { load(); }, [load]);

  const after = () => { load(); onChange && onChange(); };

  const refund = async (o, tickets) => {
    const refundable = o.tickets.filter((t) => !t.refund && t.price > 0 && (t.status === "valid" || data.cancelled));
    const choose = data.policy.partial || data.cancelled;
    const html = `<p style="margin:0 0 8px">${escapeHtml(o.buyer.name)} · ${escapeHtml(o.tierName)}</p>${choose && refundable.length > 1
      ? refundable.map((t) => `<label style="display:flex;gap:8px;align-items:center;justify-content:flex-start;margin:4px 0"><input type="checkbox" class="evt-rf" value="${escapeHtml(t._id)}" checked /> ${escapeHtml(t.name)} · ${escapeHtml(t.code)} · ${escapeHtml(naira(t.price))}</label>`).join("")
      : `<p>${refundable.length} ticket(s) · ${escapeHtml(naira(refundable.reduce((s, t) => s + t.price, 0)))}</p>`}`;
    const res = await Swal.fire({
      title: "Refund tickets", html, input: "text", inputPlaceholder: "Reason (shown to the buyer)", showCancelButton: true, confirmButtonText: "Refund with Paystack",
      preConfirm: (reason) => {
        const ids = Array.from(document.querySelectorAll(".evt-rf:checked")).map((x) => x.value);
        if (choose && refundable.length > 1 && !ids.length) { Swal.showValidationMessage("Tick at least one ticket"); return false; }
        return { reason, ids: choose && refundable.length > 1 ? ids : tickets };
      },
    });
    if (!res.isConfirmed) return;
    await send(o, { ticketIds: res.value.ids || undefined, reason: res.value.reason });
  };

  const send = async (o, body) => {
    setBusy(o._id);
    let r = await api.post(`/api/events/orders/${o._id}/refund`, body);
    if (!r.ok && r.data?.code === "POLICY" && isAdmin) {
      const ask = await Swal.fire({ icon: "warning", title: "Outside the refund policy", text: `${r.data.error} Refund anyway? Give a reason (it is logged).`, input: "text", inputValidator: (v) => (!v || !v.trim() ? "A reason is needed" : undefined), showCancelButton: true, confirmButtonText: "Refund anyway" });
      if (ask.isConfirmed) r = await api.post(`/api/events/orders/${o._id}/refund`, { ...body, override: true, reason: ask.value });
      else { setBusy(""); return; }
    }
    setBusy("");
    if (!r.ok) { ErrorMessage(r.data?.error || r.error || "The refund didn't go through"); return after(); }
    SuccessToast(r.data.message || "Refunded");
    after();
  };

  const refundAll = async () => {
    const res = await Swal.fire({ icon: "warning", title: "Refund every paid ticket?", text: "Each order still holding paid tickets is refunded in full with Paystack. Tickets already refunded are skipped, so nobody is refunded twice.", showCancelButton: true, confirmButtonText: "Refund all", confirmButtonColor: "#dc2626" });
    if (!res.isConfirmed) return;
    setBusy("all");
    const r = await api.post(`/api/events/${eventId}/refund-all`, {});
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error);
    const f = r.data.failed || [];
    if (f.length) ErrorMessage(`${r.data.refunded} order(s) refunded (${naira(r.data.amount)}). ${f.length} didn't go through: ${f.map((x) => `${x.buyer}: ${x.error}`).join("; ").slice(0, 300)}`);
    else SuccessToast(`${r.data.refunded} order(s) refunded: ${naira(r.data.amount)}`);
    after();
  };

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!data) return <Loader2 className="h-4 w-4 animate-spin" />;
  const owed = data.orders.filter((o) => o.tickets.some((t) => !t.refund && t.price > 0));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-muted-foreground">Refund policy: {POLICY_TEXT(data.policy)}</p>
        {data.cancelled && data.canRefund && owed.length > 0 && <Button variant="destructive" size="sm" onClick={refundAll} disabled={!!busy}>{busy === "all" && <Loader2 className="h-4 w-4 animate-spin" />}Refund all ({owed.length})</Button>}
      </div>
      {data.orders.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No paid orders yet.</CardContent></Card>
      ) : data.orders.map((o) => {
        const st = ORDER_STATUS[o.status] || [o.status, "outline"];
        const retry = o.refunds.find((r) => ["unknown", "sent"].includes(r.status));
        const canRefundMore = data.canRefund && o.status === "paid" && o.paidVia !== "door" && o.tickets.some((t) => !t.refund && t.price > 0 && (t.status === "valid" || data.cancelled));
        return (
          <Card key={o._id}>
            <CardContent className="space-y-2 p-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words font-medium">{o.buyer.name} <span className="font-normal text-muted-foreground">· {o.buyer.email}{o.buyer.phone ? ` · ${o.buyer.phone}` : ""}</span></p>
                  <p className="text-muted-foreground">{o.qty} × {o.tierName} · {naira(o.total)}{o.billRef ? ` · ORD/${o.billRef}` : ""} · {lagosWhen(o.createdAt)}</p>
                  {o.status === "paid" && o.paidVia && <p className="text-xs text-muted-foreground">Paid {HOW_PAID[o.paidVia] || o.paidVia}{o.paidMethod ? ` · ${o.paidMethod}` : ""}{o.takenBy ? ` · taken by ${o.takenBy}` : ""}</p>}
                  {o.status === "reserved" && o.reserveUntil && <p className="text-xs text-muted-foreground">Released if unpaid at {lagosWhen(o.reserveUntil)}</p>}
                  {o.reason && <p className="text-destructive">{o.reason}</p>}
                </div>
                <Badge variant={st[1]}>{st[0]}</Badge>
              </div>
              {o.tickets.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {o.tickets.map((t) => (
                    <span key={t._id} className="rounded border px-2 py-1 text-xs">{t.name} · <span className="font-mono">{t.code}</span> · {t.refund ? (REFUND_STATUS[t.refund.status] || t.refund.status) : t.status === "valid" ? (t.checkedIn ? "Checked in" : "Valid") : "Cancelled"}</span>
                  ))}
                </div>
              )}
              {o.refunds.length > 0 && (
                <ul className="space-y-0.5 text-xs text-muted-foreground">
                  {o.refunds.map((r) => <li key={r.id}>{naira(r.amount)}{r.kept > 0 ? ` (${naira(r.kept)} of Paystack's charge kept)` : ""} · {REFUND_STATUS[r.status] || r.status} · {r.by} · {lagosWhen(r.at)}{r.error ? ` · ${r.error}` : ""}</li>)}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                {retry && data.canRefund && <Button size="sm" variant="outline" disabled={busy === o._id} onClick={() => send(o, { refundId: retry.id })}><RotateCcw className="h-4 w-4" />Try the refund again</Button>}
                {canRefundMore && !retry && <Button size="sm" variant="outline" disabled={busy === o._id} onClick={() => refund(o)}>{busy === o._id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Undo2 className="h-4 w-4" />}Refund…</Button>}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
