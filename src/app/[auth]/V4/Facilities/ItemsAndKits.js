"use client";

// Administrators and warehouse managers: how each item behaves, and kits.
//   GET /api/facilities/items?warehouse=&all=1 · PUT /api/facilities/items/:productId · /api/facilities/kits

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { askFor, confirm, toastError, toastSuccess } from "@/lib/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Stepper } from "./NewRequest";
import { selectCls, useSend } from "./shared";

const SHOWN = 100;

function KitForm({ kit, items, onClose, onSaved }) {
  const [name, setName] = useState(kit?.name || "");
  const [lines, setLines] = useState(kit?.lines || []);
  const { busy, send } = useSend();
  const add = (productId) => {
    const i = items.find((x) => x.productId === productId);
    if (i && !lines.some((l) => l.productId === productId)) setLines([...lines, { productId, name: i.name, pieces: 1 }]);
  };
  const save = async () => {
    const body = { name, lines: lines.map(({ productId, pieces }) => ({ productId, pieces })) };
    const r = await send("kit", kit ? "PUT" : "POST", `/api/facilities/kits${kit ? `/${kit.id}` : ""}`, body);
    if (r) { toastSuccess("Kit saved"); onSaved(); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{kit ? "Change kit" : "New kit"}</DialogTitle><DialogDescription>Items often asked for together. Staff add a kit with one tap.</DialogDescription></DialogHeader>
        <div className="space-y-1.5"><Label htmlFor="kit-name">Name</Label><Input id="kit-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Science practical set" /></div>
        <div className="space-y-1.5">
          <Label htmlFor="kit-add">Add an item</Label>
          <select id="kit-add" className={selectCls} value="" onChange={(e) => add(e.target.value)}>
            <option value="">Choose an item</option>
            {items.filter((i) => !lines.some((l) => l.productId === i.productId)).map((i) => <option key={i.productId} value={i.productId}>{i.name}</option>)}
          </select>
        </div>
        <ul className="divide-y rounded-xl border empty:hidden">
          {lines.map((l) => (
            <li key={l.productId} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className="min-w-0 flex-1">{l.name}</span>
              <Stepper label={l.name} value={l.pieces} onChange={(n) => setLines(lines.map((x) => (x.productId === l.productId ? { ...x, pieces: n } : x)))} />
              <Button variant="ghost" size="icon" aria-label={`Remove ${l.name}`} onClick={() => setLines(lines.filter((x) => x.productId !== l.productId))}><Trash2 className="h-4 w-4" /></Button>
            </li>
          ))}
        </ul>
        <DialogFooter><Button disabled={Boolean(busy) || !name.trim() || !lines.length || lines.some((l) => !l.pieces)} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save kit</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function ItemsAndKits({ warehouses }) {
  const mine = warehouses.filter((w) => w.kept);
  const [warehouse, setWarehouse] = useState((mine[0] || warehouses[0])?.id || "");
  const [items, setItems] = useState(null);
  const [kits, setKits] = useState([]);
  const [q, setQ] = useState("");
  const [kitOpen, setKitOpen] = useState(null); // null | {} (new) | a kit
  const { busy, send } = useSend();

  const loadKits = useCallback(async () => {
    const r = await api.get("/api/facilities/kits");
    if (r.ok) setKits(r.data || []);
  }, []);
  useEffect(() => { loadKits(); }, [loadKits]);
  useEffect(() => {
    if (!warehouse) return undefined;
    let gone = false;
    setItems(null);
    api.get(`/api/facilities/items?warehouse=${warehouse}&all=1`).then((r) => {
      if (gone) return;
      if (!r.ok) toastError(r.error || "Couldn't load the items");
      setItems(r.ok ? r.data.items : []);
    });
    return () => { gone = true; };
  }, [warehouse]);
  const list = useMemo(() => (items || []).filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase())), [items, q]);

  const edit = async (i) => {
    const v = await askFor({
      title: i.name, text: "Applies in every store.", confirmText: "Save",
      fields: [
        { name: "nature", label: "This item", type: "select", value: i.nature, options: [{ value: "consumed", label: "Is used up" }, { value: "returnable", label: "Must come back" }] },
        { name: "days", label: "Days to bring it back", type: "number", min: 1, max: 365, value: String(i.days), hint: "For items that must come back. The storekeeper can change the date when handing over." },
        { name: "monthlyLimit", label: "Most pieces one person can ask for in a month", type: "number", min: 0, value: i.monthlyLimit ? String(i.monthlyLimit) : "", hint: "Leave empty for no limit." },
        { name: "hidden", label: "Hide it: staff can't ask for it", type: "checkbox", value: i.hidden },
      ],
    });
    if (!v) return;
    const saved = await send("item", "PUT", `/api/facilities/items/${i.productId}`, { nature: v.nature, days: v.days || 7, monthlyLimit: v.monthlyLimit || 0, hidden: v.hidden === true });
    if (!saved) return;
    toastSuccess("Saved");
    setItems((all) => all.map((x) => (x.productId === i.productId ? { ...x, ...saved } : x)));
  };
  const remove = async (k) => {
    if (!(await confirm({ title: `Delete the kit "${k.name}"?`, text: "Past requests don't change.", confirmText: "Delete", danger: true }))) return;
    if (await send("kit", "DELETE", `/api/facilities/kits/${k.id}`)) { toastSuccess("Kit deleted"); loadKits(); }
  };

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Kits</h2>
          <Button size="sm" variant="outline" disabled={!items?.length} onClick={() => setKitOpen({})}><Plus className="h-4 w-4" />New kit</Button>
        </div>
        {!kits.length && <p className="text-sm text-muted-foreground">No kits yet. A kit is a set of items often asked for together.</p>}
        <ul className="divide-y rounded-xl border bg-card empty:hidden">
          {kits.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
              <span className="min-w-0"><span className="block text-sm font-medium">{k.name}</span><span className="block text-xs text-muted-foreground">{k.lines.map((l) => `${l.name} × ${l.pieces}`).join(", ")}</span></span>
              <span className="flex shrink-0">
                <Button variant="ghost" size="icon" aria-label={`Change ${k.name}`} onClick={() => setKitOpen(k)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" aria-label={`Delete ${k.name}`} disabled={Boolean(busy)} onClick={() => remove(k)}><Trash2 className="h-4 w-4" /></Button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Items</h2>
        <p className="text-sm text-muted-foreground">Every item starts as used up. Set the ones that must come back, like balls and projectors.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          {warehouses.length > 1 && <select aria-label="Store" className={`${selectCls} sm:w-56`} value={warehouse} onChange={(e) => setWarehouse(e.target.value)}>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>}
          <Input aria-label="Search items" placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} className="sm:w-72" />
        </div>
        {!items && warehouse && <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading items…</p>}
        {items && (
          <ul className="divide-y rounded-xl border bg-card">
            {list.slice(0, SHOWN).map((i) => (
              <li key={i.id}>
                <button type="button" onClick={() => edit(i)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-muted/50">
                  <span className="min-w-0"><span className="block text-sm font-medium">{i.name}</span><span className="block text-xs text-muted-foreground">{i.available.toLocaleString("en-NG")} in store{i.monthlyLimit ? ` · limit ${i.monthlyLimit} a month` : ""}</span></span>
                  <span className="flex shrink-0 flex-wrap justify-end gap-1">
                    {i.hidden && <Badge variant="outline">Hidden</Badge>}
                    <Badge variant={i.nature === "returnable" ? "default" : "secondary"}>{i.nature === "returnable" ? `Comes back, ${i.days} day${i.days === 1 ? "" : "s"}` : "Used up"}</Badge>
                  </span>
                </button>
              </li>
            ))}
            {!list.length && <li className="px-3 py-6 text-center text-sm text-muted-foreground">{q ? "No item with that name." : "No items in this store."}</li>}
            {list.length > SHOWN && <li className="px-3 py-3 text-center text-xs text-muted-foreground">{list.length - SHOWN} more. Search to find them.</li>}
          </ul>
        )}
      </section>
      {kitOpen && <KitForm kit={kitOpen.id ? kitOpen : null} items={items || []} onClose={() => setKitOpen(null)} onSaved={() => { setKitOpen(null); loadKits(); }} />}
    </div>
  );
}
