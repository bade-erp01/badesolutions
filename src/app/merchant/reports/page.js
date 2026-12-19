"use client";

import { useEffect, useState } from "react";
import { BarChart3, Boxes, Download, PackageCheck } from "lucide-react";
import api from "@/portals/merchant/lib/api";
import { RequireLogin, useSession } from "@/portals/merchant/lib/session";
import AppHeader from "@/portals/merchant/components/AppHeader";
import { Alert, Button, Card, Field } from "@/portals/merchant/components/ui";
import { inventoryPdf, purchaseDumpPdf, qty, salesDumpPdf } from "@/portals/merchant/lib/pdf";

// Reports, downloaded as PDF only:
//   GET /reports/sales-dump?from&to&warehouse     GET /reports/purchase-dump?from&to&warehouse
//   GET /reports/inventory?warehouse&level
const iso = (d) => d.toISOString().slice(0, 10);
const firstOfMonth = () => `${iso(new Date()).slice(0, 8)}01`;
const selectCls = "h-12 w-full rounded-xl border border-p-line bg-p-surface px-4 text-[15px]";
const dateCls = "h-12 w-full rounded-xl border border-p-line bg-p-surface px-4 text-[15px]";

function Reports() {
  const { me } = useSession();
  const [warehouses, setWarehouses] = useState([]);

  useEffect(() => {
    // the warehouses holding this merchant's products (from the inventory report)
    api.get("/reports/inventory").then((r) => r.ok && setWarehouses(r.data.warehouses || []));
  }, []);

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-5 px-4 pb-12 pt-5">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Reports</h1>
          <p className="text-sm text-p-muted">Download your sales and stock at {me?.business?.name || "the business"} as PDF.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <SalesDump me={me} warehouses={warehouses} />
          <PurchaseDump me={me} warehouses={warehouses} />
          <Inventory me={me} warehouses={warehouses} />
        </div>
      </main>
    </>
  );
}

function SalesDump({ me, warehouses }) {
  const [from, setFrom] = useState(firstOfMonth);
  const [to, setTo] = useState(() => iso(new Date()));
  const [warehouse, setWarehouse] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [last, setLast] = useState(null);

  const download = async () => {
    setBusy(true);
    setError("");
    const q = new URLSearchParams({ from, to });
    if (warehouse) q.set("warehouse", warehouse);
    const r = await api.get(`/reports/sales-dump?${q}`);
    if (!r.ok) {
      setBusy(false);
      return setError(r.error);
    }
    setLast(r.data);
    try {
      await salesDumpPdf(r.data, me);
    } catch (e) {
      setError("The PDF could not be created. Please try again.");
    }
    setBusy(false);
  };

  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-p-ink text-white"><BarChart3 className="h-5 w-5" /></span>
        <div>
          <h2 className="font-semibold">Sales dump</h2>
          <p className="text-sm text-p-muted">Every invoice line of your products in a period, with a total per product. Quantities only.</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="From"><input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className={dateCls} /></Field>
        <Field label="To"><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className={dateCls} /></Field>
      </div>
      <Field label="Warehouse">
        <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} className={selectCls}>
          <option value="">All warehouses</option>
          {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </Field>
      {error && <Alert>{error}</Alert>}
      {last && !error && (
        <Alert kind="ok">
          Downloaded: {last.totals.invoices} invoices, {last.totals.lines} lines.
          {last.products[0] ? ` Top product: ${last.products[0].product} (${qty(last.products[0])}).` : " No sales in this period."}
        </Alert>
      )}
      <Button onClick={download} disabled={busy || !from || !to} className="w-full">
        <Download className="h-4 w-4" /> {busy ? "Preparing PDF…" : "Download PDF"}
      </Button>
    </Card>
  );
}

function PurchaseDump({ me, warehouses }) {
  const [from, setFrom] = useState(firstOfMonth);
  const [to, setTo] = useState(() => iso(new Date()));
  const [warehouse, setWarehouse] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [last, setLast] = useState(null);

  const download = async () => {
    setBusy(true);
    setError("");
    const q = new URLSearchParams({ from, to });
    if (warehouse) q.set("warehouse", warehouse);
    const r = await api.get(`/reports/purchase-dump?${q}`);
    if (!r.ok) {
      setBusy(false);
      return setError(r.error);
    }
    setLast(r.data);
    try {
      await purchaseDumpPdf(r.data, me);
    } catch (e) {
      setError("The PDF could not be created. Please try again.");
    }
    setBusy(false);
  };

  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-p-ink text-white"><PackageCheck className="h-5 w-5" /></span>
        <div>
          <h2 className="font-semibold">Purchase dump</h2>
          <p className="text-sm text-p-muted">What the business bought from you and posted to its warehouses, with prices and totals.</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="From"><input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className={dateCls} /></Field>
        <Field label="To"><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className={dateCls} /></Field>
      </div>
      <Field label="Warehouse">
        <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} className={selectCls}>
          <option value="">All warehouses</option>
          {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </Field>
      {error && <Alert>{error}</Alert>}
      {last && !error && (
        <Alert kind="ok">
          Downloaded: {last.totals.orders} purchase orders, ₦{Number(last.totals.value).toLocaleString("en-NG")}.
          {last.totals.orders ? "" : " Nothing was posted in this period."}
        </Alert>
      )}
      <Button onClick={download} disabled={busy || !from || !to} className="w-full">
        <Download className="h-4 w-4" /> {busy ? "Preparing PDF…" : "Download PDF"}
      </Button>
    </Card>
  );
}

function Inventory({ me, warehouses }) {
  const [warehouse, setWarehouse] = useState("");
  const [level, setLevel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const download = async () => {
    setBusy(true);
    setError("");
    const q = new URLSearchParams();
    if (warehouse) q.set("warehouse", warehouse);
    if (level) q.set("level", level);
    const r = await api.get(`/reports/inventory?${q}`);
    if (!r.ok) {
      setBusy(false);
      return setError(r.error);
    }
    try {
      await inventoryPdf(r.data, me);
    } catch (e) {
      setError("The PDF could not be created. Please try again.");
    }
    setBusy(false);
  };

  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-p-ink text-white"><Boxes className="h-5 w-5" /></span>
        <div>
          <h2 className="font-semibold">Inventory</h2>
          <p className="text-sm text-p-muted">Your products&apos; stock in each warehouse, their level and the last 30 days&apos; sales.</p>
        </div>
      </div>
      <Field label="Warehouse">
        <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} className={selectCls}>
          <option value="">All warehouses</option>
          {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </Field>
      <Field label="Products">
        <select value={level} onChange={(e) => setLevel(e.target.value)} className={selectCls}>
          <option value="">All products</option>
          <option value="low">Running low only</option>
          <option value="out">Out of stock only</option>
        </select>
      </Field>
      {error && <Alert>{error}</Alert>}
      <Button onClick={download} disabled={busy} className="w-full">
        <Download className="h-4 w-4" /> {busy ? "Preparing PDF…" : "Download PDF"}
      </Button>
    </Card>
  );
}

export default function ReportsPage() {
  return (
    <RequireLogin>
      <Reports />
    </RequireLogin>
  );
}
