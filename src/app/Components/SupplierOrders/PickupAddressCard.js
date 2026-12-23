"use client";

// A supplier's pickup address: where couriers collect the products it sends to customers
// (backend lib/dropship/pickup.js). Staff enter it here; the supplier can change it in the merchant portal.
//   GET / PUT /api/vendors/:vendorId/pickup-address   { address: { name, phone, line1, city, state, zip } }
//   → { address, set, updatedAt, updatedBy, states }

import { useCallback, useEffect, useState } from "react";
import moment from "moment";
import { Loader2, MapPin } from "lucide-react";
import api from "@/lib/api";
import { toastError, toastSuccess } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const SELECT = "h-9 w-full rounded-md border bg-background px-2 text-sm";
const EMPTY = { name: "", phone: "", line1: "", city: "", state: "", zip: "" };

export default function PickupAddressCard({ vendorId, canEdit = false }) {
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const path = `/api/vendors/${encodeURIComponent(vendorId)}/pickup-address`;

  const load = useCallback(async () => {
    const r = await api.get(path);
    if (!r.ok) return setError(r.data?.error || r.error || "Couldn't load the pickup address.");
    setError("");
    setView(r.data);
  }, [path]);
  useEffect(() => {
    load();
  }, [load]);

  const edit = () => {
    setForm({ ...EMPTY, ...(view?.address || {}) });
    setEditing(true);
  };
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    const r = await api.put(path, { address: form });
    setSaving(false);
    if (!r.ok) return toastError(r.data?.error || r.error || "The address wasn't saved.");
    setView(r.data);
    setEditing(false);
    toastSuccess("Pickup address saved.");
  };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (error) return null; // e.g. no permission to see supplier orders
  const a = view?.address || EMPTY;

  return (
    <section className="rounded-md border p-4" aria-labelledby="pickup-address">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="pickup-address" className="flex items-center gap-2 font-semibold">
            <MapPin className="h-4 w-4" aria-hidden="true" /> Pickup address (for couriers)
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">Where couriers collect products this supplier sends straight to your customers. The supplier can also change it in the merchant portal.</p>
        </div>
        {canEdit && view && !editing && (
          <Button type="button" variant="outline" size="sm" onClick={edit}>
            {view.set ? "Change" : "Add address"}
          </Button>
        )}
      </div>

      {!view ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading…
        </p>
      ) : editing ? (
        <form onSubmit={save} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="pk-name">Contact name</Label>
              <Input id="pk-name" required maxLength={80} value={form.name} onChange={set("name")} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pk-phone">Phone</Label>
              <Input id="pk-phone" required type="tel" maxLength={20} value={form.phone} onChange={set("phone")} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="pk-line1">Street address</Label>
              <Input id="pk-line1" required maxLength={200} value={form.line1} onChange={set("line1")} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pk-city">City</Label>
              <Input id="pk-city" required maxLength={60} value={form.city} onChange={set("city")} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pk-state">State</Label>
              <select id="pk-state" required className={SELECT} value={form.state} onChange={set("state")}>
                <option value="">Choose a state</option>
                {(view.states || []).map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pk-zip">Postal code (6 digits)</Label>
              <Input id="pk-zip" required maxLength={6} inputMode="numeric" pattern="\d{6}" value={form.zip} onChange={set("zip")} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={saving}>
              {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden="true" />}Save address
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : view.set ? (
        <div className="mt-3 text-sm">
          <p className="font-medium">{a.name}{a.phone ? ` · ${a.phone}` : ""}</p>
          <p>{a.line1}</p>
          <p>{[a.city, a.state, a.zip].filter(Boolean).join(", ")}</p>
          {view.updatedAt && (
            <p className="mt-1 text-xs text-muted-foreground">
              Changed {moment(view.updatedAt).format("D MMM YYYY, h:mm a")}{view.updatedBy ? ` by ${view.updatedBy}` : ""}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">No pickup address yet. Couriers can&apos;t be booked for this supplier&apos;s orders until it is added.</p>
      )}
    </section>
  );
}
