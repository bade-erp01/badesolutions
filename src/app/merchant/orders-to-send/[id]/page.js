"use client";

// One order to send (GET /api/portal/merchant/supplier-orders/:id): where it goes, the items at
// your prices, and Accept / Decline / Mark sent / Mark delivered.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import api from "@/portals/merchant/lib/api";
import { useReconnect } from "@/portals/merchant/lib/live";
import { RequireLogin } from "@/portals/merchant/lib/session";
import AppHeader from "@/portals/merchant/components/AppHeader";
import { Alert, Button, Card, Field, Input, SupplyStateBadge, naira, when } from "@/portals/merchant/components/ui";

const STATE_LABEL = { new: "New", accepted: "Accepted", sent: "Sent", delivered: "Delivered", declined: "Declined", cancelled: "Cancelled" };
const DONE = {
  accept: "Accepted. The business has been told.",
  decline: "Declined. The business can see your reason.",
  sent: "Marked sent. The customer has been told.",
  delivered: "Marked delivered.",
};

function qty(it) {
  const parts = [];
  if (it.cartons) parts.push(`${it.cartons} ctn`);
  if (it.loose) parts.push(`${it.loose} pcs`);
  return parts.join(" + ") || `${it.pieces || 0} pcs`;
}

function OrderToSend() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(""); // "" | "decline" | "sent"
  const [reason, setReason] = useState("");
  const [carrier, setCarrier] = useState("");
  const [tracking, setTracking] = useState("");

  const load = useCallback(async () => {
    const r = await api.get(`/supplier-orders/${encodeURIComponent(id)}`);
    if (r.ok) {
      setOrder(r.data);
      setError("");
    } else setError(r.error);
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);
  useReconnect(load);

  const act = async (action, body = {}) => {
    setBusy(true);
    setError("");
    setDone("");
    const r = await api.post(`/supplier-orders/${encodeURIComponent(id)}/${action}`, body);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setForm("");
    setDone(DONE[action]);
    return load();
  };

  const s = order?.state;
  const open = s === "new" || s === "accepted";
  // a courier the business booked collects it: the courier's collection marks it sent (backend lib/dropship/courier.js)
  const courierBooked = Boolean(order?.courier && ["booking", "check", "booked", "in-transit"].includes(order.courier.status));

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-4 px-4 pb-32 pt-5">
        <Link href="/merchant/orders-to-send" className="text-sm font-medium text-p-muted hover:text-p-ink">
          ← All orders to send
        </Link>
        {error && <Alert>{error}</Alert>}
        {done && <Alert kind="ok">{done}</Alert>}
        {!order && !error && <p className="py-10 text-center text-sm text-p-muted">Loading…</p>}
        {order && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight">{order.reference}</h1>
              <SupplyStateBadge state={order.state} />
            </div>

            <Card className="grid gap-3 p-4 text-sm sm:grid-cols-2">
              <div className="space-y-0.5">
                <p className="text-p-muted">Send to</p>
                <p className="font-semibold">{order.shipTo?.name || "—"}</p>
                {order.shipTo?.phone && (
                  <p>
                    <a href={`tel:${order.shipTo.phone}`} className="underline">{order.shipTo.phone}</a>
                  </p>
                )}
                <p className="whitespace-pre-line">{order.shipTo?.address || "No address given. Ask the business."}</p>
              </div>
              <div className="space-y-0.5">
                <p>
                  <span className="text-p-muted">Received: </span>
                  {when(order.createdAt)}
                </p>
                {(order.carrier || order.tracking) && (
                  <p>
                    <span className="text-p-muted">Carrier / tracking: </span>
                    {[order.carrier, order.tracking].filter(Boolean).join(" · ")}
                  </p>
                )}
                {order.sentAt && (
                  <p>
                    <span className="text-p-muted">Sent: </span>
                    {when(order.sentAt)}
                  </p>
                )}
                {order.deliveredAt && (
                  <p>
                    <span className="text-p-muted">Delivered: </span>
                    {when(order.deliveredAt)}
                  </p>
                )}
                {order.declinedReason && (
                  <p className="text-p-bad">
                    <span className="font-semibold">Declined: </span>
                    {order.declinedReason}
                  </p>
                )}
              </div>
            </Card>

            {s === "new" && <Alert kind="warn">Accept if you can send this to the customer, or decline it.</Alert>}
            {order.courier && ["booking", "check", "booked"].includes(order.courier.status) && (
              <Alert kind="info">
                {order.courier.name || "A courier"} is coming to collect this parcel from your pickup address
                {order.courier.eta ? ` (${order.courier.eta})` : ""}. Have it packed and ready.
                {order.courier.trackingNumber ? ` Tracking: ${order.courier.trackingNumber}.` : ""}{" "}
                {order.courier.labelUrl && (
                  <a href={order.courier.labelUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Print the label</a>
                )}
                {" "}It is marked sent when the courier collects it.
              </Alert>
            )}
            {s === "accepted" && !courierBooked && <Alert kind="info">Send it to the customer, then mark it sent.</Alert>}
            {s === "cancelled" && <Alert kind="info">The business cancelled this order. Don&apos;t send it.</Alert>}

            <Card className="divide-y divide-p-line">
              {(order.items || []).map((it, i) => (
                <div key={`${it.code}-${i}`} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{it.name}</p>
                    <p className="text-xs text-p-muted">
                      {it.code ? `${it.code} · ` : ""}
                      {naira(it.buyingPrice)} per carton
                    </p>
                  </div>
                  <span className="text-sm">{qty(it)}</span>
                  <span className="w-28 text-right text-sm font-semibold">{naira(it.total)}</span>
                </div>
              ))}
              <div className="flex justify-between p-4 font-semibold">
                <span>Total</span>
                <span>{naira(order.total)}</span>
              </div>
            </Card>

            {form === "" && (open || s === "sent") && (
              <div className="flex flex-wrap gap-2">
                {s === "new" && (
                  <Button variant="success" disabled={busy} onClick={() => act("accept")}>
                    {busy ? "Saving…" : "Accept"}
                  </Button>
                )}
                {open && !courierBooked && (
                  <Button variant={s === "accepted" ? "success" : "outline"} disabled={busy} onClick={() => setForm("sent")}>
                    Mark sent
                  </Button>
                )}
                {s === "sent" && (
                  <Button variant="success" disabled={busy} onClick={() => act("delivered")}>
                    {busy ? "Saving…" : "Mark delivered"}
                  </Button>
                )}
                {open && (
                  <Button variant="danger" disabled={busy} onClick={() => setForm("decline")}>
                    Decline
                  </Button>
                )}
              </div>
            )}

            {form === "sent" && (
              <Card className="space-y-3 p-4">
                <p className="text-sm text-p-muted">The customer gets the carrier and tracking number, if you give them.</p>
                <Field label="Carrier (optional)">
                  <Input value={carrier} maxLength={80} onChange={(e) => setCarrier(e.target.value)} placeholder="For example: a courier company" />
                </Field>
                <Field label="Tracking number (optional)">
                  <Input value={tracking} maxLength={120} onChange={(e) => setTracking(e.target.value)} />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button variant="success" disabled={busy} onClick={() => act("sent", { carrier: carrier.trim(), tracking: tracking.trim() })}>
                    {busy ? "Saving…" : "Mark sent"}
                  </Button>
                  <Button variant="outline" disabled={busy} onClick={() => setForm("")}>
                    Back
                  </Button>
                </div>
              </Card>
            )}

            {form === "decline" && (
              <Card className="space-y-3 p-4">
                <Field label="Why are you declining?" hint="The business sees this.">
                  <textarea value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} rows={3} className="w-full rounded-xl border border-p-line bg-p-surface px-4 py-3 text-[15px]" />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button variant="danger" disabled={busy || reason.trim().length < 3} onClick={() => act("decline", { reason: reason.trim() })}>
                    {busy ? "Saving…" : "Decline order"}
                  </Button>
                  <Button variant="outline" disabled={busy} onClick={() => setForm("")}>
                    Back
                  </Button>
                </div>
              </Card>
            )}

            {(order.history || []).length > 0 && (
              <Card className="space-y-1 p-4 text-sm">
                <p className="font-semibold">History</p>
                {order.history.map((h, i) => (
                  <p key={`${h.state}-${i}`}>
                    {STATE_LABEL[h.state] || h.state} · <span className="text-p-muted">{when(h.at)}</span>
                    {h.note ? <span className="text-p-muted"> · {h.note}</span> : null}
                  </p>
                ))}
              </Card>
            )}
          </>
        )}
      </main>
    </>
  );
}

export default function OrderToSendPage() {
  return (
    <RequireLogin>
      <OrderToSend />
    </RequireLogin>
  );
}
