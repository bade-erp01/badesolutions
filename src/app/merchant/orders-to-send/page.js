"use client";

// Orders to send: products the business sells that you send straight to its customer
// (backend lib/dropship/supplierOrders.js, GET /api/portal/merchant/supplier-orders?state=).

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import api from "@/portals/merchant/lib/api";
import { useReconnect } from "@/portals/merchant/lib/live";
import { RequireLogin, useSession } from "@/portals/merchant/lib/session";
import AppHeader from "@/portals/merchant/components/AppHeader";
import PickupAddress from "@/portals/merchant/components/PickupAddress";
import { Alert, Card, SupplyStateBadge, day, naira } from "@/portals/merchant/components/ui";

const TABS = [
  ["new", "New"],
  ["accepted", "Accepted"],
  ["sent", "Sent"],
  ["delivered", "Delivered"],
  ["declined", "Declined"],
  ["cancelled", "Cancelled"],
  ["", "All"],
];

function OrdersToSend() {
  const { me } = useSession();
  const params = useSearchParams();
  const first = params.get("state");
  const [state, setState] = useState(TABS.some(([k]) => k === first) ? first : "new");
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const r = await api.get(`/supplier-orders?state=${encodeURIComponent(state)}`);
    if (r.ok) {
      setRows(Array.isArray(r.data) ? r.data : []);
      setError("");
    } else setError(r.error);
  }, [state]);

  useEffect(() => {
    setRows(null);
    load();
  }, [load]);
  useReconnect(load);

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-4 px-4 pb-12 pt-5">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Orders to send</h1>
          <p className="text-sm text-p-muted">Orders paid at {me?.business?.name || "the business"} that you send straight to the customer.</p>
        </div>

        <PickupAddress />

        <div className="flex gap-1 overflow-x-auto pb-1" role="group" aria-label="Which orders">
          {TABS.map(([key, label]) => (
            <button
              key={key || "all"}
              onClick={() => setState(key)}
              aria-pressed={state === key}
              className={`h-10 whitespace-nowrap rounded-lg px-3 text-sm font-semibold ${state === key ? "bg-p-ink text-white" : "border border-p-line bg-p-surface text-p-muted hover:text-p-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && <Alert>{error}</Alert>}
        {!rows && !error && <p className="py-10 text-center text-sm text-p-muted">Loading…</p>}
        {rows && rows.length === 0 && <Card className="p-8 text-center text-sm text-p-muted">No orders here.</Card>}
        {rows && rows.length > 0 && (
          <Card className="divide-y divide-p-line">
            {rows.map((o) => (
              <Link key={o.id} href={`/merchant/orders-to-send/${o.id}`} className="flex items-center gap-3 p-4 hover:bg-p-bg">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{o.reference}</span>
                    <SupplyStateBadge state={o.state} />
                  </div>
                  <p className="truncate text-sm text-p-muted">
                    {o.shipTo?.name ? `To ${o.shipTo.name} · ` : ""}
                    {(o.items || []).length} item{(o.items || []).length === 1 ? "" : "s"} · {day(o.createdAt)}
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

export default function OrdersToSendPage() {
  return (
    <RequireLogin>
      <Suspense>
        <OrdersToSend />
      </Suspense>
    </RequireLogin>
  );
}
