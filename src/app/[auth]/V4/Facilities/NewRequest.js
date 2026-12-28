"use client";

// Ask a store for items.   GET /api/facilities/items?warehouse=, /kits · POST /api/facilities/requests

import { useEffect, useMemo, useState } from "react";
import { Loader2, Minus, Plus, Search } from "lucide-react";
import api from "@/lib/api";
import { toastInfo, toastSuccess } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { pcs, selectCls, todayLagos, useSend } from "./shared";

const SHOWN = 60;

export function Stepper({ value, onChange, max, label }) {
  const n = Number(value) || 0;
  const set = (v) => onChange(Math.max(0, max === undefined ? v : Math.min(max, v)));
  return (
    <span className="flex shrink-0 items-center gap-1">
      <Button type="button" variant="outline" size="icon" aria-label={`Less ${label}`} disabled={n <= 0} onClick={() => set(n - 1)}><Minus className="h-4 w-4" /></Button>
      <Input inputMode="numeric" aria-label={`Pieces of ${label}`} className="h-9 w-16 text-center tabular-nums" value={n || ""} placeholder="0" onChange={(e) => set(parseInt(e.target.value.replace(/\D/g, ""), 10) || 0)} />
      <Button type="button" variant="outline" size="icon" aria-label={`More ${label}`} disabled={max !== undefined && n >= max} onClick={() => set(n + 1)}><Plus className="h-4 w-4" /></Button>
    </span>
  );
}

export default function NewRequest({ warehouses, onClose, onDone }) {
  const [warehouse, setWarehouse] = useState(warehouses.length === 1 ? warehouses[0].id : "");
  const [items, setItems] = useState(null);
  const [kits, setKits] = useState([]);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [want, setWant] = useState({}); // item id → pieces
  const [form, setForm] = useState({ purpose: "", usedFor: "", neededOn: "", note: "" });
  const { busy, send } = useSend();

  useEffect(() => { api.get("/api/facilities/kits").then((r) => r.ok && setKits(r.data || [])); }, []);
  useEffect(() => {
    if (!warehouse) return undefined;
    let gone = false;
    setItems(null); setWant({}); setError("");
    api.get(`/api/facilities/items?warehouse=${warehouse}`).then((r) => {
      if (gone) return;
      if (r.ok) setItems(r.data.items); else setError(r.error || "Couldn't load the items");
    });
    return () => { gone = true; };
  }, [warehouse]);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    // chosen first, then what is on the shelf, then what has run out
    return (items || []).filter((i) => words.every((w) => i.name.toLowerCase().includes(w)))
      .sort((a, b) => Number(b.available > 0) - Number(a.available > 0));
  }, [items, q]);
  const chosen = (items || []).filter((i) => want[i.id] > 0);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const addKit = (kit) => {
    const byProduct = new Map((items || []).map((i) => [i.productId, i]));
    const missing = kit.lines.filter((l) => !byProduct.has(l.productId)).map((l) => l.name);
    setWant((w) => {
      const next = { ...w };
      for (const l of kit.lines) { const i = byProduct.get(l.productId); if (i) next[i.id] = Math.max(next[i.id] || 0, l.pieces); }
      return next;
    });
    if (missing.length) toastInfo(`Not in this store: ${missing.join(", ")}`);
  };

  const submit = async (e) => {
    e.preventDefault();
    const r = await send("ask", "POST", "/api/facilities/requests", { warehouseId: warehouse, ...form, lines: chosen.map((i) => ({ itemId: i.id, pieces: want[i.id] })) });
    if (!r) return;
    toastSuccess("Sent to the storekeeper");
    onDone(r.id);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="flex flex-col gap-0 p-0 max-sm:inset-0 max-sm:h-dvh max-sm:max-h-none max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none sm:max-h-[90dvh] sm:max-w-2xl">
        <DialogHeader className="border-b px-4 py-4 text-left sm:px-6">
          <DialogTitle>Request items</DialogTitle>
          <DialogDescription>The storekeeper gets your request and hands the items over.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
            {warehouses.length !== 1 && (
              <div className="space-y-1.5">
                <Label htmlFor="fac-wh">Store</Label>
                <select id="fac-wh" className={`${selectCls} h-11 sm:h-9`} value={warehouse} onChange={(e) => setWarehouse(e.target.value)} required>
                  <option value="">{warehouses.length ? "Choose a store" : "No store yet"}</option>
                  {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="fac-purpose">What are they for?</Label>
                <Input id="fac-purpose" className="h-11 sm:h-9" value={form.purpose} onChange={set("purpose")} maxLength={200} required placeholder="Science practical" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fac-for">Class or place <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Input id="fac-for" className="h-11 sm:h-9" value={form.usedFor} onChange={set("usedFor")} maxLength={80} placeholder="JSS2" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fac-on">Needed on <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Input id="fac-on" type="date" className="h-11 sm:h-9" min={todayLagos()} value={form.neededOn} onChange={set("neededOn")} />
              </div>
            </div>

            {warehouse && (
              <div className="space-y-2">
                {kits.length > 0 && items && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-muted-foreground">Add a kit:</span>
                    {kits.map((k) => <Button key={k.id} type="button" size="sm" variant="outline" onClick={() => addKit(k)}><Plus className="h-3.5 w-3.5" />{k.name}</Button>)}
                  </div>
                )}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input aria-label="Search items" className="h-11 pl-9 sm:h-9" placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                {!items && !error && <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading items…</p>}
                {items && (
                  <ul className="divide-y rounded-xl border">
                    {list.slice(0, SHOWN).map((i) => (
                      <li key={i.id} className={`flex items-center justify-between gap-3 px-3 py-2.5 ${want[i.id] > 0 ? "bg-muted/60" : ""}`}>
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">{i.name}</span>
                          <span className="block text-xs text-muted-foreground">
                            {i.available > 0 ? `${i.available.toLocaleString("en-NG")} in store` : "None in store"}
                            {i.nature === "returnable" ? ` · bring back in ${i.days} day${i.days === 1 ? "" : "s"}` : ""}
                            {i.monthlyLimit ? ` · limit ${i.monthlyLimit} a month` : ""}
                            {i.perCarton > 1 ? ` · carton of ${i.perCarton}` : ""}
                          </span>
                        </span>
                        <Stepper label={i.name} value={want[i.id]} onChange={(n) => setWant((w) => ({ ...w, [i.id]: n }))} />
                      </li>
                    ))}
                    {!list.length && <li className="px-3 py-6 text-center text-sm text-muted-foreground">{q ? "No item with that name." : "This store has no items to request."}</li>}
                    {list.length > SHOWN && <li className="px-3 py-3 text-center text-xs text-muted-foreground">{list.length - SHOWN} more. Search to find them.</li>}
                  </ul>
                )}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="fac-note">Note to the storekeeper <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Textarea id="fac-note" rows={2} maxLength={500} value={form.note} onChange={set("note")} />
            </div>
          </div>
          <div className="space-y-2 border-t bg-background px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-6">
            {chosen.length > 0 && <p className="line-clamp-2 text-xs text-muted-foreground">{chosen.map((i) => `${i.name}: ${pcs(want[i.id])}`).join(" · ")}</p>}
            <Button type="submit" className="h-11 w-full" disabled={Boolean(busy) || !chosen.length || !form.purpose.trim()}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}{chosen.length ? `Send request (${chosen.length} item${chosen.length === 1 ? "" : "s"})` : "Choose at least one item"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
