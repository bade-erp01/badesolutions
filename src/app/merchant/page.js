"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Boxes, ClipboardList, PackageX, Truck, Warehouse } from "lucide-react";
import api from "@/portals/merchant/lib/api";
import { useLive, useReconnect } from "@/portals/merchant/lib/live";
import { RequireLogin } from "@/portals/merchant/lib/session";
import AppHeader from "@/portals/merchant/components/AppHeader";
import { Alert, Card, qtyText } from "@/portals/merchant/components/ui";

function Overview() {
  const [s, setS] = useState(null);
  const [error, setError] = useState("");
  const [awaitingYou, setAwaitingYou] = useState(0);

  const loadSummary = () => api.get("/summary").then((r) => (r.ok ? setS(r.data) : setError(r.error)));
  // purchase requests from the business waiting for an answer (not critical: no error shown)
  const loadAwaiting = () => api.get("/purchase-requests?box=incoming&state=awaiting_merchant").then((r) => r.ok && setAwaitingYou(r.data.awaitingYou || 0));

  useEffect(() => {
    loadSummary();
    loadAwaiting();
  }, []);

  // live: new or answered purchase requests, deliveries of your goods
  useLive("purchase-request:changed", loadAwaiting);
  useLive("invoice:delivery", loadSummary);
  useReconnect(() => {
    loadSummary();
    loadAwaiting();
  });

  const tiles = s
    ? [
        { label: "Products", value: s.products, icon: Boxes, href: "/merchant/products" },
        { label: "Warehouses stocking them", value: s.warehouses, icon: Warehouse, href: "/merchant/products" },
        { label: "Running low", value: s.lowStock, icon: AlertTriangle, href: "/merchant/products?level=low", tone: s.lowStock ? "warn" : "" },
        { label: "Out of stock", value: s.outOfStock, icon: PackageX, href: "/merchant/products?level=out", tone: s.outOfStock ? "bad" : "" },
        { label: "Sold this month", value: qtyText(s.soldThisMonth || {}), icon: Boxes, href: "/merchant/invoices" },
        { label: "Deliveries in progress", value: s.openDeliveries, icon: Truck, href: "/merchant/invoices?status=pending" },
        { label: "Purchase requests to answer", value: awaitingYou, icon: ClipboardList, href: "/merchant/purchase-orders", tone: awaitingYou ? "warn" : "" },
      ]
    : [];

  const toneCls = { warn: "text-p-warn", bad: "text-p-bad" };

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-5 px-4 pb-12 pt-5">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Overview</h1>
          <p className="text-sm text-p-muted">Your products at this business, how much is in stock and how much has sold.</p>
        </div>
        {error && <Alert>{error}</Alert>}
        {!s && !error ? (
          <p className="py-10 text-center text-sm text-p-muted">Loading…</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {tiles.map(({ label, value, icon: Icon, href, tone }) => (
              <Link key={label} href={href}>
                <Card className="h-full space-y-2 p-4 transition hover:border-p-ink/30">
                  <Icon className={`h-5 w-5 ${toneCls[tone] || "text-p-muted"}`} />
                  <p className={`text-2xl font-bold tabular-nums ${toneCls[tone] || ""}`}>{value ?? 0}</p>
                  <p className="text-sm text-p-muted">{label}</p>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
    </>
  );
}

export default function Home() {
  return (
    <RequireLogin>
      <Overview />
    </RequireLogin>
  );
}
