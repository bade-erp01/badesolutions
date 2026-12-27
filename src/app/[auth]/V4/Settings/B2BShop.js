"use client";

// Settings → B2B shop (backend controllers/b2bConnection.js): gives a one-time code that connects this
// business to its company on B2Bseller, and disconnects it. The code is shown once and never stored here.

import { useCallback, useEffect, useState } from "react";
import { Copy, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { confirm } from "@/lib/feedback";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";

const SELECT = "h-9 w-full rounded-md border bg-background px-2 text-sm";
const when = (d) => new Date(d).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });

export default function B2BShop() {
  const [data, setData] = useState(null);
  const [problem, setProblem] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [code, setCode] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setProblem("");
    const r = await api.get("/api/B2BConnection");
    if (!r.ok) return setProblem(r.error || "Could not load the B2B shop settings");
    setData(r.data);
    setWarehouseId((w) => w || r.data.warehouseId || (r.data.warehouses?.length === 1 ? r.data.warehouses[0].id : ""));
    if (r.data.connected) setCode(null);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const getCode = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await api.post("/api/B2BConnection/code", { warehouseId });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.error || "Could not get a code");
    setCode(r.data);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code.code);
      SuccessToast("Code copied");
    } catch {
      ErrorMessage("Could not copy. Select the code and copy it.");
    }
  };
  const disconnect = async () => {
    if (!(await confirm({ title: "Disconnect the B2B shop?", text: "It stops getting your products, prices, stock and customers at once, and deletes its copy. Your BADE records don't change.", confirmText: "Disconnect", danger: true }))) return;
    setBusy(true);
    const r = await api.del("/api/B2BConnection");
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.error || "Could not disconnect");
    SuccessToast("B2B shop disconnected");
    load();
  };

  if (!data) {
    return problem ? (
      <p className="text-sm text-red-600">
        {problem}{" "}
        <button type="button" className="underline" onClick={load}>
          Try again
        </button>
      </p>
    ) : (
      <div className="flex justify-center py-12 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold">B2B shop</h2>
        <p className="text-sm text-muted-foreground">
          B2Bseller is a separate website where your trade customers order from you. Once connected, it copies your products, selling prices, stock and customers&apos; names, emails and price lists. Cost prices, vendors and debts are never sent.
        </p>
      </div>

      <section className="space-y-4 rounded-lg border p-4">
        {data.connected ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 text-sm">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {data.seller || "B2Bseller"} <Badge variant="secondary">Connected</Badge>
              </p>
              <p className="text-muted-foreground">
                Sells from {data.warehouses.find((w) => w.id === data.warehouseId)?.name || "a warehouse that no longer exists"}. Connected {when(data.connectedAt)} by {data.connectedBy || "an admin"}.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={disconnect} disabled={busy}>
              Disconnect
            </Button>
          </div>
        ) : (
          <form onSubmit={getCode} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="b2b-warehouse">Warehouse B2B orders are sold from</Label>
              <select id="b2b-warehouse" className={SELECT} required value={warehouseId} onChange={(e) => { setWarehouseId(e.target.value); setCode(null); }}>
                <option value="">Choose a warehouse</option>
                {data.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">To change it later, disconnect and connect again.</p>
            </div>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              {code ? "Get another code" : "Get a code"}
            </Button>
          </form>
        )}
        {code && !data.connected && (
          <div className="space-y-2 border-t pt-4">
            <Label htmlFor="b2b-code">Paste this code in B2Bseller, on its Connection page</Label>
            <div className="flex gap-2">
              <Input id="b2b-code" readOnly value={code.code} onFocus={(e) => e.target.select()} />
              <Button type="button" variant="outline" onClick={copy}>
                <Copy className="mr-1 h-4 w-4" />
                Copy
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              It works once, until {when(code.expiresAt)}. Give it only to the person setting up your B2B shop.{" "}
              <button type="button" className="underline" onClick={load}>
                I&apos;ve pasted it
              </button>
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
