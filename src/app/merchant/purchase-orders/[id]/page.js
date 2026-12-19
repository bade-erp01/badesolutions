"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import api from "@/portals/merchant/lib/api";
import { useLive, useReconnect } from "@/portals/merchant/lib/live";
import { RequireLogin, useSession } from "@/portals/merchant/lib/session";
import { purchaseOrderPdf } from "@/portals/merchant/lib/pdf";
import PdfButton from "@/portals/merchant/components/PdfButton";
import AppHeader from "@/portals/merchant/components/AppHeader";
import { Alert, Button, Card, Field, OrderStateBadge, naira, qtyText, when } from "@/portals/merchant/components/ui";

const whole = (v) => {
  const n = Number(v);
  return v === "" ? 0 : Number.isInteger(n) && n >= 0 ? n : null;
};
const lineTotal = (l, cartons, pieces) => cartons * l.price + (l.piecesPerCarton > 0 ? (pieces * l.price) / l.piecesPerCarton : 0);

function OrderDetail() {
  const { me } = useSession();
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [qty, setQty] = useState({}); // line id → { cartons, pieces } as typed
  const [note, setNote] = useState("");
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  const take = (o) => {
    setOrder(o);
    setQty(Object.fromEntries(o.lines.map((l) => [l.id, { cartons: String(l.cartons), pieces: String(l.pieces) }])));
  };

  const load = () => api.get(`/purchase-requests/${id}`).then((r) => (r.ok ? take(r.data.request) : setError(r.error)));
  useEffect(() => {
    load();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // live: the business (or another of your logins) changed this request
  useLive("purchase-request:changed", (e) => {
    if (e.id !== String(id) || busy) return; // busy: this tab's own answer is being saved
    if (e.reason === "withdrawn") {
      setDone("");
      setDeclining(false);
    }
    load();
  });
  useReconnect(load);

  const answering = order?.origin === "business" && order?.state === "awaiting_merchant";

  // what the merchant typed, checked line by line
  const typed = useMemo(() => {
    if (!order) return { lines: [], total: 0, problem: "" };
    let problem = "";
    const lines = order.lines.map((l) => {
      const c = whole(qty[l.id]?.cartons ?? l.cartons);
      const p = whole(qty[l.id]?.pieces ?? l.pieces);
      if (c === null || p === null) problem = "Quantities must be whole numbers.";
      else if (l.piecesPerCarton > 0 && p >= l.piecesPerCarton) problem = `${l.name}: pieces must be fewer than ${l.piecesPerCarton}.`;
      return { line: l, cartons: c ?? 0, pieces: p ?? 0 };
    });
    if (!problem && !lines.some((x) => x.cartons || x.pieces)) problem = "Every quantity is 0. Decline the request instead.";
    return { lines, total: lines.reduce((s, x) => s + lineTotal(x.line, x.cartons, x.pieces), 0), problem };
  }, [order, qty]);

  const changed = typed.lines.filter((x) => x.cartons !== x.line.cartons || x.pieces !== x.line.pieces).length;

  const accept = async () => {
    setBusy(true);
    setError("");
    const r = await api.post(`/purchase-requests/${id}/respond`, {
      action: "accept",
      lines: typed.lines.map((x) => ({ id: x.line.id, cartons: x.cartons, pieces: x.pieces })),
      note,
    });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    take(r.data.request);
    setDone(changed ? "Accepted with your changes. The business has been told." : "Accepted. The business has been told.");
  };

  const decline = async () => {
    setBusy(true);
    setError("");
    const r = await api.post(`/purchase-requests/${id}/respond`, { action: "decline", reason });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    take(r.data.request);
    setDeclining(false);
    setDone("Declined. The business can see your reason.");
  };

  const set = (lineId, field) => (e) => setQty((q) => ({ ...q, [lineId]: { ...q[lineId], [field]: e.target.value } }));

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-4 px-4 pb-32 pt-5">
        <Link href={`/merchant/purchase-orders${order?.origin === "merchant" ? "?box=sent" : ""}`} className="text-sm font-medium text-p-muted hover:text-p-ink">
          ← All purchase orders
        </Link>
        {error && <Alert>{error}</Alert>}
        {done && <Alert kind="ok">{done}</Alert>}
        {!order && !error && <p className="py-10 text-center text-sm text-p-muted">Loading…</p>}
        {order && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight">{order.ref}</h1>
              <OrderStateBadge state={order.state} />
              <PdfButton className="ml-auto" make={() => purchaseOrderPdf(order, me)} />
            </div>
            <Card className="grid gap-3 p-4 text-sm sm:grid-cols-2">
              <p>
                <span className="text-p-muted">Deliver to: </span>
                {order.warehouse?.name || "—"}
              </p>
              <p>
                <span className="text-p-muted">{order.origin === "merchant" ? "You sent it" : "Sent by"}: </span>
                {order.origin === "merchant" ? when(order.sentAt) : `${order.sentBy || "the business"}, ${when(order.sentAt)}`}
              </p>
              {order.note && (
                <p className="sm:col-span-2">
                  <span className="text-p-muted">Your note: </span>
                  {order.note}
                </p>
              )}
              {order.respondedAt && (
                <p className="sm:col-span-2">
                  <span className="text-p-muted">{order.state === "declined" ? "Declined" : "Answered"} by: </span>
                  {order.respondedBy}, {when(order.respondedAt)}
                </p>
              )}
              {order.declineReason && (
                <p className="sm:col-span-2 text-p-bad">
                  <span className="font-semibold">Reason: </span>
                  {order.declineReason}
                </p>
              )}
              {order.reply && (
                <p className="sm:col-span-2">
                  <span className="text-p-muted">Your reply: </span>
                  {order.reply}
                </p>
              )}
              {order.state === "withdrawn" && <p className="sm:col-span-2 text-p-muted">The business took this request back to change it.</p>}
            </Card>

            {answering && (
              <Alert kind="warn">
                Check each product. Change a quantity if you can&apos;t supply all of it (0 if none), then accept, or decline the whole request.
              </Alert>
            )}

            <Card className="divide-y divide-p-line">
              {typed.lines.map(({ line: l, cartons, pieces }) => (
                <div key={l.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{l.name}</p>
                    <p className="text-xs text-p-muted">
                      {naira(l.price)} per carton{l.piecesPerCarton ? ` · ${l.piecesPerCarton} pcs per carton` : ""}
                    </p>
                  </div>
                  {answering ? (
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-p-muted">
                        Cartons
                        <input inputMode="numeric" value={qty[l.id]?.cartons ?? ""} onChange={set(l.id, "cartons")} className="mt-1 block h-10 w-20 rounded-lg border border-p-line bg-p-surface px-2 text-sm text-p-ink" />
                      </label>
                      <label className="text-xs text-p-muted">
                        Pieces
                        <input inputMode="numeric" value={qty[l.id]?.pieces ?? ""} onChange={set(l.id, "pieces")} className="mt-1 block h-10 w-20 rounded-lg border border-p-line bg-p-surface px-2 text-sm text-p-ink" />
                      </label>
                    </div>
                  ) : (
                    <span className="text-sm">{qtyText({ cartons: l.cartons, pieces: l.pieces })}</span>
                  )}
                  <span className="w-28 text-right text-sm font-semibold">{naira(answering ? lineTotal(l, cartons, pieces) : l.total)}</span>
                </div>
              ))}
              <div className="flex justify-between p-4 font-semibold">
                <span>Total</span>
                <span>{naira(answering ? typed.total : order.total)}</span>
              </div>
            </Card>

            {order.adjustments?.length > 0 && (
              <Card className="space-y-1 p-4 text-sm">
                <p className="font-semibold">You changed</p>
                {order.adjustments.map((a) => (
                  <p key={a.line}>
                    {a.name}: {qtyText(a.from)} → {qtyText(a.to)}
                  </p>
                ))}
              </Card>
            )}

            {answering && !declining && (
              <Card className="space-y-3 p-4">
                <Field label="Note to the business (optional)">
                  <textarea value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} rows={2} className="w-full rounded-xl border border-p-line bg-p-surface px-4 py-3 text-[15px]" />
                </Field>
                {typed.problem && <Alert kind="warn">{typed.problem}</Alert>}
                <div className="flex flex-wrap gap-2">
                  <Button variant="success" disabled={busy || Boolean(typed.problem)} onClick={accept}>
                    {busy ? "Saving…" : changed ? `Accept with ${changed} change${changed === 1 ? "" : "s"}` : "Accept"}
                  </Button>
                  <Button variant="danger" disabled={busy} onClick={() => setDeclining(true)}>
                    Decline
                  </Button>
                </div>
              </Card>
            )}

            {answering && declining && (
              <Card className="space-y-3 p-4">
                <Field label="Why are you declining?" hint="The business sees this.">
                  <textarea value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} rows={3} className="w-full rounded-xl border border-p-line bg-p-surface px-4 py-3 text-[15px]" />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button variant="danger" disabled={busy || !reason.trim()} onClick={decline}>
                    {busy ? "Saving…" : "Decline request"}
                  </Button>
                  <Button variant="outline" disabled={busy} onClick={() => setDeclining(false)}>
                    Back
                  </Button>
                </div>
              </Card>
            )}
          </>
        )}
      </main>
    </>
  );
}

export default function OrderPage() {
  return (
    <RequireLogin>
      <OrderDetail />
    </RequireLogin>
  );
}
