"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import api from "@/portals/merchant/lib/api";
import { RequireLogin, useSession } from "@/portals/merchant/lib/session";
import AppHeader from "@/portals/merchant/components/AppHeader";
import { Alert, Button, Card, Field, Input, naira } from "@/portals/merchant/components/ui";

const MAX_LINES = 99;
const whole = (v) => {
  const n = Number(v);
  return v === "" || v === undefined ? 0 : Number.isInteger(n) && n >= 0 ? n : null;
};

function NewOrder() {
  const { me } = useSession();
  const router = useRouter();
  const [warehouses, setWarehouses] = useState(null);
  const [warehouse, setWarehouse] = useState("");
  const [items, setItems] = useState(null);
  const [search, setSearch] = useState("");
  const [qty, setQty] = useState({}); // stockId → { cartons, pieces } as typed
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/purchase-requests/catalogue").then((r) => {
      if (!r.ok) return setError(r.error);
      setWarehouses(r.data.warehouses);
      if (r.data.warehouses.length === 1) setWarehouse(r.data.warehouses[0].id);
    });
  }, []);

  useEffect(() => {
    if (!warehouse) return;
    setItems(null);
    setQty({});
    api.get(`/purchase-requests/catalogue?warehouse=${warehouse}`).then((r) => (r.ok ? setItems(r.data.items) : setError(r.error)));
  }, [warehouse]);

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (items || []).filter((i) => !s || i.name.toLowerCase().includes(s));
  }, [items, search]);

  const order = useMemo(() => {
    let problem = "";
    const lines = [];
    for (const i of items || []) {
      const c = whole(qty[i.stockId]?.cartons);
      const p = whole(qty[i.stockId]?.pieces);
      if (c === null || p === null) problem = `${i.name}: quantities must be whole numbers.`;
      else if (i.piecesPerCarton > 0 && p >= i.piecesPerCarton) problem = `${i.name}: pieces must be fewer than ${i.piecesPerCarton}.`;
      else if (c || p) lines.push({ item: i, cartons: c, pieces: p, total: c * i.price + (i.piecesPerCarton ? (p * i.price) / i.piecesPerCarton : 0) });
    }
    if (lines.length > MAX_LINES) problem = `At most ${MAX_LINES} products per purchase order.`;
    return { lines, total: lines.reduce((s, l) => s + l.total, 0), problem };
  }, [items, qty]);

  const set = (stockId, field) => (e) => setQty((q) => ({ ...q, [stockId]: { ...q[stockId], [field]: e.target.value } }));

  const send = async () => {
    setBusy(true);
    setError("");
    const r = await api.post("/purchase-requests", {
      warehouseId: warehouse,
      note,
      lines: order.lines.map((l) => ({ stockId: l.item.stockId, cartons: l.cartons, pieces: l.pieces })),
    });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    router.push(`/merchant/purchase-orders/${r.data.request.id}`);
  };

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-4 px-4 pb-40 pt-5">
        <Link href="/merchant/purchase-orders?box=sent" className="text-sm font-medium text-p-muted hover:text-p-ink">
          ← Purchase orders
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight">New purchase order</h1>
          <p className="text-sm text-p-muted">Offer {me?.business?.name || "the business"} stock of your products. They review it before ordering.</p>
        </div>
        {error && <Alert>{error}</Alert>}
        {!warehouses && !error && <p className="py-10 text-center text-sm text-p-muted">Loading…</p>}
        {warehouses && warehouses.length === 0 && <Card className="p-8 text-center text-sm text-p-muted">None of your products are stocked in a warehouse of this business yet.</Card>}

        {warehouses && warehouses.length > 0 && (
          <Card className="space-y-3 p-4">
            <Field label="Warehouse to deliver to">
              <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} className="h-12 w-full rounded-xl border border-p-line bg-p-surface px-4 text-[15px]">
                <option value="">Choose a warehouse</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </Field>
            {warehouse && <Input placeholder="Search your products" value={search} onChange={(e) => setSearch(e.target.value)} />}
          </Card>
        )}

        {warehouse && !items && !error && <p className="py-6 text-center text-sm text-p-muted">Loading products…</p>}
        {items && shown.length === 0 && <Card className="p-6 text-center text-sm text-p-muted">No products match.</Card>}
        {items && shown.length > 0 && (
          <Card className="divide-y divide-p-line">
            {shown.map((i) => (
              <div key={i.stockId} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{i.name}</p>
                  <p className="text-xs text-p-muted">
                    {naira(i.price)} per carton{i.piecesPerCarton ? ` · ${i.piecesPerCarton} pcs per carton` : ""} · {i.inStock} ctn in stock now
                  </p>
                </div>
                <label className="text-xs text-p-muted">
                  Cartons
                  <input inputMode="numeric" value={qty[i.stockId]?.cartons ?? ""} onChange={set(i.stockId, "cartons")} placeholder="0" className="mt-1 block h-10 w-20 rounded-lg border border-p-line bg-p-surface px-2 text-sm text-p-ink" />
                </label>
                <label className="text-xs text-p-muted">
                  Pieces
                  <input inputMode="numeric" value={qty[i.stockId]?.pieces ?? ""} onChange={set(i.stockId, "pieces")} placeholder="0" className="mt-1 block h-10 w-20 rounded-lg border border-p-line bg-p-surface px-2 text-sm text-p-ink" />
                </label>
              </div>
            ))}
          </Card>
        )}

        {order.lines.length > 0 && (
          <div className="fixed inset-x-0 bottom-0 border-t border-p-line bg-p-surface/95 backdrop-blur" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
            <div className="mx-auto max-w-5xl space-y-3 px-4 py-3">
              <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Note to the business (optional)" className="h-10 w-full rounded-lg border border-p-line bg-p-surface px-3 text-sm" />
              {order.problem && <Alert kind="warn">{order.problem}</Alert>}
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm">
                  {order.lines.length} product{order.lines.length === 1 ? "" : "s"} · <span className="font-semibold">{naira(order.total)}</span>
                </p>
                <Button disabled={busy || Boolean(order.problem)} onClick={send}>
                  {busy ? "Sending…" : "Send purchase order"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}

export default function NewOrderPage() {
  return (
    <RequireLogin>
      <NewOrder />
    </RequireLogin>
  );
}
