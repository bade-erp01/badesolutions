"use client";

// Complimentary tickets (managers): pick a ticket type, list the people (name, email, phone; one
// per line or one by one), and BADE emails each ticket.   POST /api/events/:id/tickets

import { useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { naira, newKey, selectCls } from "./shared";

const blank = () => ({ key: newKey(), name: "", email: "", phone: "" });

export default function IssueDialog({ event, onClose }) {
  const [tierId, setTierId] = useState(event.tiers[0]?._id || "");
  const [people, setPeople] = useState([blank()]);
  const [send, setSend] = useState(true);
  const [busy, setBusy] = useState(false);
  const setP = (i, patch) => setPeople((l) => l.map((p, n) => (n === i ? { ...p, ...patch } : p)));

  const save = async () => {
    const holders = people.filter((p) => p.name.trim()).map(({ key, ...p }) => p);
    if (!holders.length) return ErrorMessage("Add at least one name");
    setBusy(true);
    const r = await api.post(`/api/events/${event._id}/tickets`, { tierId, holders, send }, { headers: { "Idempotency-Key": newKey() } });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "The tickets couldn't be issued");
    SuccessToast(`${r.data.tickets.length} ticket${r.data.tickets.length === 1 ? "" : "s"} issued${send ? " and emailed" : ""}`);
    onClose(true);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose(false)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Give complimentary tickets</DialogTitle>
          <DialogDescription>Free tickets for guests, speakers or staff. They use places like any other ticket.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Ticket type</Label>
            <select className={selectCls} value={tierId} onChange={(e) => setTierId(e.target.value)}>
              {event.tiers.map((t) => <option key={t._id} value={t._id}>{t.name} ({naira(t.price)}){t.left !== null ? ` · ${t.left} left` : ""}</option>)}
            </select>
          </div>
          {people.map((p, i) => (
            <div key={p.key} className="grid gap-2 sm:grid-cols-12">
              <Input className="sm:col-span-4" value={p.name} onChange={(e) => setP(i, { name: e.target.value })} placeholder="Full name *" maxLength={120} />
              <Input className="sm:col-span-4" type="email" value={p.email} onChange={(e) => setP(i, { email: e.target.value })} placeholder="Email (for the ticket)" maxLength={160} />
              <Input className="sm:col-span-3" value={p.phone} onChange={(e) => setP(i, { phone: e.target.value })} placeholder="Phone" maxLength={30} />
              <Button className="sm:col-span-1" type="button" size="icon" variant="ghost" disabled={people.length === 1} onClick={() => setPeople((l) => l.filter((_, n) => n !== i))} aria-label="Remove"><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          <Button type="button" size="sm" variant="outline" disabled={people.length >= 50} onClick={() => setPeople((l) => [...l, blank()])}><Plus className="h-4 w-4" />Another person</Button>
          <label className="flex items-center gap-3 text-sm"><Switch checked={send} onCheckedChange={setSend} />Email each ticket (people without an email get theirs from you)</label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onClose(false)} disabled={busy}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Issue tickets</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
