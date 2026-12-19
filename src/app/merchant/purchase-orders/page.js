"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronRight, Plus } from "lucide-react";
import api from "@/portals/merchant/lib/api";
import { useLive, useReconnect } from "@/portals/merchant/lib/live";
import { RequireLogin, useSession } from "@/portals/merchant/lib/session";
import AppHeader from "@/portals/merchant/components/AppHeader";
import { Alert, Card, OrderStateBadge, day, naira } from "@/portals/merchant/components/ui";

// "incoming": requests the business sent you; "sent": purchase orders you sent the business.
const BOXES = [
  ["incoming", "From the business"],
  ["sent", "Sent by you"],
];

function PurchaseOrders() {
  const { me } = useSession();
  const params = useSearchParams();
  const [box, setBox] = useState(params.get("box") === "sent" ? "sent" : "incoming");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    const r = await api.get(`/purchase-requests?box=${box}`);
    if (r.ok) {
      setData(r.data);
      setError("");
    } else setError(r.error);
  }, [box]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  // live: the business sent, declined, converted or took back a request
  const NOTICE = { sent: "sent you a new purchase request", declined: "declined your purchase order", converted: "accepted and ordered", withdrawn: "took back a request to change it" };
  useLive("purchase-request:changed", (e) => {
    if (NOTICE[e.reason]) setNotice({ id: e.id, text: `${me?.business?.name || "The business"} ${NOTICE[e.reason]}: ${e.ref}` });
    load();
  });
  useReconnect(load);

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-4 px-4 pb-12 pt-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Purchase orders</h1>
            <p className="text-sm text-p-muted">What {me?.business?.name || "the business"} wants to buy from you, and what you have offered them.</p>
          </div>
          <Link href="/merchant/purchase-orders/new" className="inline-flex h-10 items-center gap-2 rounded-xl bg-p-ink px-4 text-sm font-semibold text-white hover:bg-black">
            <Plus className="h-4 w-4" /> New purchase order
          </Link>
        </div>

        <div className="flex gap-1" role="group" aria-label="Which purchase orders">
          {BOXES.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setBox(key)}
              aria-pressed={box === key}
              className={`h-10 rounded-lg px-3 text-sm font-semibold ${box === key ? "bg-p-ink text-white" : "border border-p-line bg-p-surface text-p-muted hover:text-p-ink"}`}
            >
              {label}
              {key === "incoming" && data?.awaitingYou > 0 && box === "incoming" ? ` (${data.awaitingYou} new)` : ""}
            </button>
          ))}
        </div>

        {notice && (
          <Link href={`/merchant/purchase-orders/${notice.id}`} className="block">
            <Alert kind="info">{notice.text}. Open it →</Alert>
          </Link>
        )}
        {error && <Alert>{error}</Alert>}
        {!data && !error && <p className="py-10 text-center text-sm text-p-muted">Loading…</p>}
        {data && data.items.length === 0 && (
          <Card className="p-8 text-center text-sm text-p-muted">
            {box === "incoming" ? "No purchase requests from the business yet." : "You haven't sent a purchase order yet."}
          </Card>
        )}
        {data && data.items.length > 0 && (
          <Card className="divide-y divide-p-line">
            {data.items.map((o) => (
              <Link key={o.id} href={`/merchant/purchase-orders/${o.id}`} className="flex items-center gap-3 p-4 hover:bg-p-bg">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{o.ref}</span>
                    <OrderStateBadge state={o.state} />
                  </div>
                  <p className="text-sm text-p-muted">
                    {o.warehouse?.name ? `${o.warehouse.name} · ` : ""}
                    {o.lineCount} product{o.lineCount === 1 ? "" : "s"} · {day(o.sentAt)}
                  </p>
                </div>
                <span className="text-sm font-semibold">{naira(o.total)}</span>
                <ChevronRight className="h-4 w-4 text-p-muted" />
              </Link>
            ))}
          </Card>
        )}
      </main>
    </>
  );
}

export default function PurchaseOrdersPage() {
  return (
    <RequireLogin>
      <Suspense>
        <PurchaseOrders />
      </Suspense>
    </RequireLogin>
  );
}
