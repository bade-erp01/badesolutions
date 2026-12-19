"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import api from "@/portals/merchant/lib/api";
import { RequireLogin } from "@/portals/merchant/lib/session";
import AppHeader from "@/portals/merchant/components/AppHeader";
import ProductImage from "@/portals/merchant/components/ProductImage";
import { Alert, Card, LevelBadge, qtyText } from "@/portals/merchant/components/ui";

function ProductDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/products/${id}`).then((r) => (r.ok ? setData(r.data) : setError(r.error)));
  }, [id]);

  const p = data?.product;

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-4 px-4 pb-12 pt-5">
        <Link href="/merchant/products" className="text-sm font-medium text-p-muted hover:text-p-ink">
          ← All products
        </Link>
        {error && <Alert>{error}</Alert>}
        {!data && !error && <p className="py-10 text-center text-sm text-p-muted">Loading…</p>}
        {p && (
          <>
            <Card className="flex flex-wrap items-center gap-4 p-4">
              <ProductImage src={p.image} alt={p.name} className="h-20 w-20 rounded-xl border border-p-line" />
              <div className="min-w-0 flex-1 space-y-1">
                <h1 className="text-xl font-bold tracking-tight">{p.name}</h1>
                <p className="text-sm text-p-muted">{p.piecesPerCarton ? `${p.piecesPerCarton} pieces per carton` : p.unit || ""}</p>
                <LevelBadge level={p.level} />
              </div>
              <div className="grid grid-cols-2 gap-6 text-right">
                <div>
                  <p className="text-xl font-bold tabular-nums">{qtyText(p.total || {})}</p>
                  <p className="text-xs text-p-muted">in stock, all warehouses</p>
                </div>
                <div>
                  <p className="text-xl font-bold tabular-nums">{qtyText(data.sold30Days || {})}</p>
                  <p className="text-xs text-p-muted">sold, last 30 days</p>
                </div>
              </div>
            </Card>

            <Card>
              <p className="border-b border-p-line px-4 py-3 text-sm font-semibold">By warehouse</p>
              {(data.warehouses || []).length === 0 ? (
                <p className="px-4 py-6 text-sm text-p-muted">Not stocked in any warehouse yet.</p>
              ) : (
                <ul className="divide-y divide-p-line">
                  {data.warehouses.map((w) => (
                    <li key={w.warehouseId} className="flex items-center justify-between gap-3 px-4 py-3">
                      <span className="min-w-0 flex-1 truncate">{w.warehouseName}</span>
                      <span className="font-semibold tabular-nums">{qtyText(w)}</span>
                      <LevelBadge level={w.level} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}
      </main>
    </>
  );
}

export default function ProductPage() {
  return (
    <RequireLogin>
      <ProductDetail />
    </RequireLogin>
  );
}
